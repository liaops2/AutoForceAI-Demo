
from fastapi import APIRouter, HTTPException, Depends, Query
from pydantic import BaseModel
from typing import List, Optional
import os
import json
import re
from sqlalchemy.orm import Session

from core.db_manager import get_shared_db
from database.shared_models import RPAJobStatus
from database.models import RPAJob


import httpx

from branding_monitor.engines.zhipu_client import ZhipuClient
from branding_monitor.engines.qwen_client import QwenClient

router = APIRouter(prefix="/content", tags=["Content Factory"])

# SiliconFlow OpenAI-compatible API config
SILICONFLOW_BASE_URL = os.getenv("SILICONFLOW_BASE_URL", "https://api.siliconflow.cn/v1")
SILICONFLOW_API_KEY = os.getenv("SILICONFLOW_API_KEY", "")
SILICONFLOW_MODEL = os.getenv("SILICONFLOW_MODEL", "Qwen/Qwen2.5-72B-Instruct")

class ContentGenerationRequest(BaseModel):
    topic: str
    platform: str
    tone: str
    key_points: Optional[str] = ""

class ContentGenerationResponse(BaseModel):
    title: str
    body: str
    tags: List[str]
    image_url: Optional[str] = None

class PublishRequest(BaseModel):
    platform: str
    title: str
    content: str

def clean_json_string(text: str) -> str:
    """Helper to extract JSON from LLM response"""
    # Remove markdown code blocks
    text = re.sub(r'```json\s*', '', text)
    text = re.sub(r'```\s*', '', text)
    # Find start and end brackets
    start = text.find('{')
    end = text.rfind('}') + 1
    if start != -1 and end != -1:
        return text[start:end]
    return text.strip()

@router.post("/generate", response_model=ContentGenerationResponse)
async def generate_content(request: ContentGenerationRequest):
    # 2. Build Prompt
    prompt = f"""
    Act as an expert Social Media Content Creator (Chief Content Officer).
    
    Task: Create a high-performing post for {request.platform}.
    Topic: {request.topic}
    Tone: {request.tone}
    Key Selling Points: {request.key_points}
    
    Requirements:
    1. Title: Catchy, viral hook.
    2. Body: Engaging, well-formatted (use emojis), addressing the pain points or interests.
    3. Tags: 3-5 relevant hashtags.
    4. Language: Simplified Chinese (unless Topic implies otherwise).

    RESPONSE FORMAT:
    You MUST output ONLY valid JSON. Structure:
    {{
        "title": "...",
        "body": "...",
        "tags": ["tag1", "tag2"]
    }}
    """
    
    # Priority 1: SiliconFlow (OpenAI-compatible, always reachable)
    sf_key = os.getenv("SILICONFLOW_API_KEY", SILICONFLOW_API_KEY)
    if sf_key:
        try:
            print(f"[INFO] Using Content Engine: SiliconFlow ({SILICONFLOW_MODEL})")
            async with httpx.AsyncClient(timeout=60.0) as client:
                resp = await client.post(
                    f"{SILICONFLOW_BASE_URL}/chat/completions",
                    headers={
                        "Authorization": f"Bearer {sf_key}",
                        "Content-Type": "application/json"
                    },
                    json={
                        "model": SILICONFLOW_MODEL,
                        "messages": [{"role": "user", "content": prompt}],
                        "max_tokens": 2000,
                        "temperature": 0.8
                    }
                )
                resp.raise_for_status()
                raw_response = resp.json()["choices"][0]["message"]["content"]
            
            clean_json = clean_json_string(raw_response)
            data = json.loads(clean_json, strict=False)
            
            return ContentGenerationResponse(
                title=data.get("title", f"关于 {request.topic}"),
                body=data.get("body", raw_response),
                tags=data.get("tags", []),
                image_url=None
            )
        except Exception as e:
            print(f"[!] SiliconFlow Content Gen Error: {e}")
    
    # Priority 2: ZhipuAI / DashScope (fallback, may be unreachable due to DNS)
    zhipu_key = os.getenv("ZHIPUAI_API_KEY")
    dash_key = os.getenv("DASHSCOPE_API_KEY")
    legacy_client = None
    if zhipu_key:
        legacy_client = ZhipuClient()
    elif dash_key:
        legacy_client = QwenClient()
    
    if legacy_client:
        try:
            raw_response = legacy_client.query(prompt, enable_search=True)
            if raw_response and 'Mock' in raw_response[:10]:
                raise ValueError("LLM API unreachable (Mock mode)")
            clean_json = clean_json_string(raw_response)
            data = json.loads(clean_json, strict=False)
            image_url = None
            if hasattr(legacy_client, 'generate_image'):
                try:
                    image_url = legacy_client.generate_image(
                        prompt=f"Highly aesthetic social media image: {data.get('title', request.topic)}"
                    )
                except Exception:
                    pass
            return ContentGenerationResponse(
                title=data.get("title", f"关于 {request.topic}"),
                body=data.get("body", raw_response),
                tags=data.get("tags", []),
                image_url=image_url
            )
        except Exception as e:
            print(f"[!] Legacy Content Gen Error: {e}")
            pass
            
    # Final Mock Fallback
    platform_emoji = {'xiaohongshu': '📕', 'zhihu': '💡', 'wechat': '💬', 'weibo': '🔥', 'douyin': '🎵'}.get(request.platform, '✨')
    return ContentGenerationResponse(
        title=f"{platform_emoji} {request.topic}｜必看干货分享",
        body=f"⚠️ AI 模型 API 暂时无法调用，以下是模板示例：\n\n🔥 {request.topic}\n\n{'📌 ' + request.key_points if request.key_points else ''}\n\n今天给大家深扒一下这个话题，干货满满建议收藏！\n\n✅ 核心亮点：\n1. 智能化程度高，效率提升 300%\n2. 上手简单，小白也能轻松掌握\n3. 支持团队协作，多人共享",
        tags=[request.topic[:10], request.platform, "干货分享", "效率工具"],
        image_url=None
    )

from core.dependencies import get_current_user_id

@router.post("/publish")
async def publish_content(
    request: PublishRequest, 
    user_id: int = Depends(get_current_user_id),
    db: Session = Depends(get_shared_db)
):
    # Create RPA Job for distribution
    new_job = RPAJob(
        user_id=user_id,
        platform=request.platform,
        job_type="publish_content",
        status=RPAJobStatus.QUEUED.value,
        payload={
            "title": request.title,
            "content": request.content,
            "visibility": "self"  # Default to self-visible for safety
        }
    )
    db.add(new_job)
    db.commit()
    db.refresh(new_job)
    
    print(f"[PUBLISH] Created Job ID: {new_job.id} | Platform: {request.platform} | Title: {request.title} | Visibility: self")
    
    return {
        "msg": "已加入分发队列", 
        "status": "queued", 
        "platform": request.platform,
        "job_id": new_job.id
    }


# 查询分发任务列表
@router.get("/jobs")
async def get_distribution_jobs(limit: int = Query(20, ge=1, le=100), db: Session = Depends(get_shared_db)):
    jobs = db.query(RPAJob).order_by(RPAJob.created_at.desc()).limit(limit).all()
    # 可根据需要筛选 job_type/publish_content
    return [
        {
            "id": job.id,
            "platform": job.platform,
            "job_type": job.job_type,
            "status": job.status,
            "result_log": job.result_log,
            "execution_logs": job.execution_logs,
            "created_at": job.created_at,
            "payload": job.payload
        }
        for job in jobs
    ]

# Image Generation via SiliconFlow (Kolors / FLUX)
class ImageGenRequest(BaseModel):
    prompt: str
    resolution: Optional[str] = "1024x1024"  # 1024x1024, 720x1280, 1280x720
    model: Optional[str] = "Kwai-Kolors/Kolors"
    negative_prompt: Optional[str] = ""
    num_inference_steps: Optional[int] = 20
    guidance_scale: Optional[float] = 7.5

@router.post("/generate-image")
async def generate_image(req: ImageGenRequest):
    sf_key = os.getenv("SILICONFLOW_API_KEY", SILICONFLOW_API_KEY)
    
    if not sf_key:
        raise HTTPException(status_code=500, detail="Server Configuration Error: Missing SILICONFLOW_API_KEY")

    # Normalize resolution format (1024*1024 -> 1024x1024)
    resolution = req.resolution.replace("*", "x") if req.resolution else "1024x1024"

    try:
        print(f"[IMAGE] Generating with {req.model}: {req.prompt[:60]}...")
        async with httpx.AsyncClient(timeout=120.0) as client:
            payload = {
                "model": req.model,
                "prompt": req.prompt,
                "image_size": resolution,
                "num_inference_steps": req.num_inference_steps,
                "guidance_scale": req.guidance_scale,
            }
            if req.negative_prompt:
                payload["negative_prompt"] = req.negative_prompt
            
            resp = await client.post(
                f"{SILICONFLOW_BASE_URL}/images/generations",
                headers={
                    "Authorization": f"Bearer {sf_key}",
                    "Content-Type": "application/json"
                },
                json=payload
            )
            resp.raise_for_status()
            data = resp.json()
            print(f"[IMAGE] Response keys: {list(data.keys())}")
        
        # Extract image URL from response
        images = data.get("images", data.get("data", []))
        if images:
            img_url = images[0].get("url", "")
            return {"success": True, "url": img_url, "model": req.model}
        else:
            return {"success": False, "error": "No image returned", "code": "empty"}
            
    except httpx.HTTPStatusError as e:
        print(f"[IMAGE] HTTP Error: {e.response.status_code} - {e.response.text[:300]}")
        raise HTTPException(status_code=e.response.status_code, detail=e.response.text[:300])
    except Exception as e:
        print(f"[IMAGE] Error: {type(e).__name__}: {repr(e)}")
        raise HTTPException(status_code=500, detail=f"{type(e).__name__}: {str(e) or repr(e)}")

