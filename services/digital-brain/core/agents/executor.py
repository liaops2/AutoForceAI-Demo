"""
Mission Task Executor - Runs each task step using LLM
"""
import json
import os
import requests
from sqlalchemy.orm import Session
from database.models import Mission, MissionTask, MissionStatus


class MissionExecutor:
    def __init__(self, db: Session):
        self.db = db
        self.sf_api_key = os.getenv("SILICONFLOW_API_KEY")
        self.sf_base_url = os.getenv("SILICONFLOW_BASE_URL", "https://api.siliconflow.cn/v1")
        self.sf_model = os.getenv("SILICONFLOW_MODEL", "Qwen/Qwen2.5-72B-Instruct")

    def _query_llm(self, prompt: str, system: str = "") -> str:
        """Query SiliconFlow LLM"""
        if not self.sf_api_key:
            return "LLM not configured"
        
        messages = []
        if system:
            messages.append({"role": "system", "content": system})
        messages.append({"role": "user", "content": prompt})
        
        try:
            resp = requests.post(
                f"{self.sf_base_url}/chat/completions",
                headers={
                    "Authorization": f"Bearer {self.sf_api_key}",
                    "Content-Type": "application/json"
                },
                json={
                    "model": self.sf_model,
                    "messages": messages,
                    "temperature": 0.4,
                    "max_tokens": 2000
                },
                timeout=120
            )
            data = resp.json()
            if "choices" in data:
                return data["choices"][0]["message"]["content"]
            return f"LLM Error: {data.get('error', 'unknown')}"
        except Exception as e:
            return f"LLM Request Failed: {str(e)}"

    def execute_mission(self, mission_id: int) -> dict:
        """Execute all pending tasks for a mission in order"""
        mission = self.db.query(Mission).filter(Mission.id == mission_id).first()
        if not mission:
            return {"error": "Mission not found"}

        tasks = self.db.query(MissionTask).filter(
            MissionTask.mission_id == mission_id
        ).order_by(MissionTask.order_index).all()

        if not tasks:
            return {"error": "No tasks found"}

        # Collect results from completed tasks for context
        completed_results = {}
        results = []

        for task in tasks:
            # Skip already completed
            if task.status == "completed":
                completed_results[task.id] = task.result_data
                results.append({"task_id": task.id, "status": "skipped", "title": task.title})
                continue

            # Check dependencies
            deps = task.dependency_task_ids or []
            unmet = False
            for dep_id in deps:
                dep_task = self.db.query(MissionTask).filter(
                    MissionTask.id == dep_id,
                    MissionTask.mission_id == mission_id
                ).first()
                if dep_task and dep_task.status != "completed":
                    unmet = True
                    break
            
            if unmet:
                results.append({"task_id": task.id, "status": "blocked", "title": task.title})
                continue

            # Execute the task
            print(f"[Executor] Running task {task.order_index}: {task.title}")
            task.status = "running"
            self.db.commit()

            try:
                result = self._execute_task(task, completed_results)
                task.status = "completed"
                task.result_data = {"output": result}
                completed_results[task.id] = task.result_data
                self.db.commit()
                print(f"[Executor] Task {task.order_index} completed ({len(str(result))} chars)")
                results.append({"task_id": task.id, "status": "completed", "title": task.title})
            except Exception as e:
                task.status = "failed"
                task.error_log = str(e)
                self.db.commit()
                print(f"[Executor] Task {task.order_index} failed: {e}")
                results.append({"task_id": task.id, "status": "failed", "title": task.title, "error": str(e)})

        # Update mission status
        all_tasks = self.db.query(MissionTask).filter(MissionTask.mission_id == mission_id).all()
        all_done = all(t.status == "completed" for t in all_tasks)
        if all_done:
            mission.status = MissionStatus.COMPLETED
        else:
            failed = any(t.status == "failed" for t in all_tasks)
            if failed:
                mission.status = MissionStatus.FAILED
        self.db.commit()

        return {
            "mission_id": mission_id,
            "mission_status": mission.status.value if hasattr(mission.status, 'value') else str(mission.status),
            "tasks_executed": len(results),
            "results": results
        }

    def _execute_task(self, task: MissionTask, context: dict) -> str:
        """Execute a single task using LLM based on task type"""
        # Build context from previous task results
        context_str = ""
        if context:
            for tid, res in context.items():
                if res and res.get("output"):
                    context_str += f"\n\n[Previous Task Result]:\n{str(res['output'])[:1000]}"

        task_type = task.task_type or "analysis"
        
        system_prompts = {
            "research": "You are a research analyst. Provide factual, well-organized research findings. Use bullet points for clarity.",
            "analysis": "You are a strategic analyst. Analyze the given information and provide actionable insights.",
            "generate_content": "You are a creative content writer. Generate engaging, professional content based on the brief.",
            "rpa_action": "You are an automation planner. Describe the specific steps to execute this action on the target platform."
        }

        system = system_prompts.get(task_type, "You are a helpful assistant.")

        prompt = f"""Task: {task.title}
Description: {task.description}
Task Type: {task_type}
{context_str}

Please execute this task thoroughly. Provide detailed, actionable output."""

        return self._query_llm(prompt, system=system)
