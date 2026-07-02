from fastapi import APIRouter, Depends, HTTPException, BackgroundTasks
from sqlalchemy.orm import Session
from core.dependencies import get_db
from database.models import DigitalEmployee, Mission, MissionTask, Project, AgentRole, EmployeeSkill
from core.agents.planner import MissionPlanner
from core.agents.executor import MissionExecutor
from pydantic import BaseModel
from typing import List, Optional

router = APIRouter(prefix="/agents", tags=["digital-employees"])

# --- Pydantic Schemas ---
class AgentSkillCreate(BaseModel):
    tool_name: str
    config: Optional[dict] = {}

class AgentCreate(BaseModel):
    name: str
    role: str # strategist, executor, archivist
    description: str
    system_prompt: Optional[str] = ""
    capabilities: List[str] = []
    skills: List[AgentSkillCreate] = []

class MissionCreate(BaseModel):
    employee_id: int
    title: str
    objective: str

# --- Endpoints ---

@router.post("/{project_id}/employees")
def create_employee(project_id: int, agent: AgentCreate, db: Session = Depends(get_db)):
    # role is now a plain String column, no enum conversion needed
    db_agent = DigitalEmployee(
        project_id=project_id,
        name=agent.name,
        role=agent.role,
        description=agent.description,
        system_prompt=agent.system_prompt,
        capabilities=agent.capabilities
    )
    db.add(db_agent)
    db.commit()
    db.refresh(db_agent)
    
    # Create Skills
    for skill in agent.skills:
        db.add(EmployeeSkill(
            employee_id=db_agent.id,
            tool_name=skill.tool_name,
            config=skill.config
        ))
    
    if agent.skills:
        db.commit()
        db.refresh(db_agent)
        
    return db_agent

@router.get("/{project_id}/employees")
def list_employees(project_id: int, db: Session = Depends(get_db)):
    return db.query(DigitalEmployee).filter(DigitalEmployee.project_id == project_id).all()

@router.post("/missions")
def create_mission(mission: MissionCreate, background_tasks: BackgroundTasks, db: Session = Depends(get_db)):
    # 1. Create Mission Record
    emp = db.query(DigitalEmployee).get(mission.employee_id)
    if not emp:
        raise HTTPException(status_code=404, detail="Agent not found")

    db_mission = Mission(
        project_id=emp.project_id,
        assigned_to=mission.employee_id,
        title=mission.title,
        objective=mission.objective
    )
    
    db.add(db_mission)
    db.commit()
    db.refresh(db_mission)
    
    # 2. Trigger Planning (Sync for Demo responsiveness)
    planner = MissionPlanner(db)
    
    try:
        planner.create_plan(db_mission.id)
        db.refresh(db_mission) 
    except Exception as e:
        print(f"Planning failed: {e}")
    
    # 3. Auto-execute tasks in background
    if db_mission.tasks:
        def run_executor(mission_id):
            from core.db_manager import SharedSessionLocal
            bg_db = SharedSessionLocal()
            try:
                executor = MissionExecutor(bg_db)
                executor.execute_mission(mission_id)
            except Exception as e:
                print(f"[Background Executor] Error: {e}")
            finally:
                bg_db.close()
        
        background_tasks.add_task(run_executor, db_mission.id)
    
    return db_mission

@router.get("/missions/{mission_id}")
def get_mission(mission_id: int, db: Session = Depends(get_db)):
    mission = db.query(Mission).filter(Mission.id == mission_id).first()
    if not mission:
        raise HTTPException(status_code=404, detail="Mission not found")
        
    return {
        "mission": {
            "id": mission.id,
            "title": mission.title,
            "objective": mission.objective,
            "status": mission.status.value if hasattr(mission.status, 'value') else str(mission.status),
            "plan_summary": mission.plan_summary,
            "assigned_to": mission.assigned_to
        },
        "tasks": mission.tasks
    }

@router.post("/missions/{mission_id}/execute")
def execute_mission(mission_id: int, background_tasks: BackgroundTasks, db: Session = Depends(get_db)):
    """Manually trigger execution of a mission's tasks"""
    mission = db.query(Mission).filter(Mission.id == mission_id).first()
    if not mission:
        raise HTTPException(status_code=404, detail="Mission not found")
    
    def run_executor(mid):
        from core.db_manager import SharedSessionLocal
        bg_db = SharedSessionLocal()
        try:
            executor = MissionExecutor(bg_db)
            executor.execute_mission(mid)
        except Exception as e:
            print(f"[Executor] Error: {e}")
        finally:
            bg_db.close()
    
    background_tasks.add_task(run_executor, mission_id)
    return {"message": "Execution started", "mission_id": mission_id}

@router.get("/{project_id}/missions")
def list_project_missions(project_id: int, db: Session = Depends(get_db)):
    return db.query(Mission).filter(Mission.project_id == project_id).all()
