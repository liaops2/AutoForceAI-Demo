# 开发与调试坑点记录

本文档记录了在开发、部署和调试思渡AI数字员工平台过程中遇到的关键 Bug 及其修复方案，供后续开发参考。

---

## 1. Mock 登录返回假 Token 而非 JWT

### 症状
- 调用 `POST /agents/{id}/employees` 返回 `401 Not authenticated`
- 后端日志：`[AUTH ERROR] Could not decode token: valid_sess...`

### 根因
`auth_router.py` 中三处 Mock 登录分支（`/auth/organization`、`/auth/me`、`/auth/organization/join`）返回了硬编码字符串 `"valid_session"` 而非真正的 JWT Token。

前端拿到 `"valid_session"` 后作为 Bearer Token 发送，后端 `decode_token()` 用 HS256 解码失败。

### 修复
在三处返回前调用 `create_access_token()` 生成真实 JWT：
```python
fresh_token = create_access_token(data={
    "sub": user.username,
    "user_id": user.id,
    "role": user.role.value if hasattr(user.role, 'value') else user.role,
    "org_id": user.organization_id,
    "nickname": user.nickname,
    "avatar": user.avatar
})
return {"access_token": fresh_token, ...}
```

### 教训
**Mock 数据的格式必须与生产数据一致**，尤其是 Token、ID 等需要被下游代码解析的字段。

---

## 2. SQLAlchemy Enum 大小写不匹配

### 症状
- 创建数字员工：`LookupError: 'executor' is not among the defined enum values. Enum name: agentrole. Possible values: STRATEGIST, EXECUTOR, ARCHIVIST, CUSTOMER_SE...`
- 查询员工列表：返回空响应，后端同样报 LookupError

### 根因
SQLAlchemy 的 `Column(Enum(AgentRole))` 默认使用枚举的 **NAME**（大写 `STRATEGIST`），但前端传入的是 **VALUE**（小写 `strategist`）。

数据库中的数据也是混合大小写：旧数据为大写（通过 SQLAlchemy 插入），新数据为小写（前端直传）。

### 修复
1. **写入端**：最初添加 enum 转换逻辑 `AgentRole[agent.role.upper()]`
2. **读取端**：发现查询时同样报错，因为读取时也会做 enum 映射
3. **最终方案**：将 `role` 列类型从 `Enum(AgentRole)` 改为 `String`，数据库数据统一规范化为小写

```python
# database/models.py
role = Column(String)  # strategist, executor, archivist, customer_service

# 数据规范化脚本
db.execute(text("UPDATE digital_employees SET role = LOWER(role)"))
```

### 教训
**SQLAlchemy Enum 类型有隐式的 name/value 映射行为**，在前后端数据格式不一致时极易踩坑。如果不需要数据库层面的枚举约束，使用 `String` 更灵活。

---

## 3. Python str.format() 与 JSON 花括号冲突

### 症状
- Mission 规划失败：`KeyError: '\n    "summary"'`
- 后端日志：`Planning failed: '\n    "summary"'`

### 根因
`prompts.py` 中的 `PLANNING_PROMPT` 模板同时包含：
- **模板变量**（单花括号）：`{agent_name}`, `{objective}`, `{capabilities}`
- **JSON 示例**（单花括号）：`{ "summary": "...", "steps": [...] }`

Python 的 `str.format()` 会把 **所有** `{}` 都当作模板变量，JSON 中的 `{ "summary" }` 被解析为变量名 `'\n    "summary"'`。

### 修复
JSON 示例中的花括号用双花括号转义：
```python
PLANNING_PROMPT = """
...
Return ONLY a JSON object like:
{{
    "summary": "...",
    "steps": [
        {{
            "step": 1,
            "title": "...",
            "type": "research",
            "dependencies": []
        }}
    ]
}}
"""
```

### 教训
**在 Python 模板字符串中，JSON 花括号必须用 `{{` / `}}` 转义**。如果模板逻辑复杂，考虑改用 `string.Template`（用 `$variable` 语法）或 f-string 来避免冲突。

---

## 4. 智谱 API Key 过期返回 "Mock"

### 症状
- Planner 生成的计划内容无法解析为 JSON
- 打印 LLM 返回内容发现是字符串 `"Mock"`

### 根因
ZhipuAI API Key 过期或额度耗尽，API 实际返回的 `content` 字段值为 `"Mock"`。由于代码没有检查返回值是否为有效内容，直接将 `"Mock"` 传入 JSON 解析导致失败。

### 修复
1. 将 Planner 的 LLM 切换为 **SiliconFlow（Qwen2.5-72B-Instruct）** 作为主模型
2. ZhipuClient 降为 fallback
3. 添加返回值有效性检查

```python
class MissionPlanner:
    def __init__(self, db):
        self.sf_api_key = os.getenv("SILICONFLOW_API_KEY")
        # ... SiliconFlow as primary, ZhipuAI as fallback
```

### 教训
**LLM API 调用必须检查返回值有效性**，特别是使用第三方 API 时，Key 过期、额度耗尽、模型降级等情况都可能返回异常内容（如 `"Mock"`、空字符串、错误提示等）。

---

## 5. Planner.py 中 except 块后的死代码

### 症状
- `UnboundLocalError: cannot access local variable 'plan_data' where it is not associated with a value`

### 根因
`planner.py` 的 `create_plan` 方法中，`try` 块解析 JSON 到 `plan_data`，`except` 块处理异常。但 `except` 块之后还有一段**重复代码**（约 30 行）直接访问 `plan_data`，当 `try` 块失败时该变量未定义。

这段代码是之前重构时遗漏删除的旧代码。

### 修复
删除 `except` 块之后的重复代码。

### 教训
**重构时务必检查所有代码路径**，特别是异常处理后的代码流。使用 `return` 提前退出可以避免 fallthrough 到不应执行的代码。

---

## 6. 数字员工角色枚举同步修改

### 症状
- 修改 `AgentRole` 枚举后，已有数据库中的数据与新枚举不兼容
- 前端和后端对 role 的格式期望不一致

### 根因
在修复 Bug #2 的过程中，同时修改了：
- Python 枚举定义
- 数据库列类型（Enum → String）
- 前端传参格式

这三处修改必须**原子性**完成，否则中间状态会导致部分功能异常。

### 修复
1. 先改数据库列类型
2. 统一规范化已有数据
3. 修改后端代码移除 enum 转换
4. 确认前端传参格式一致

### 教训
**修改数据模型时需要考虑数据迁移**，特别是类型变更（Enum → String）时需要同步处理已有数据。

---

## 7. 小红书 Web Component 按钮点击

### 症状
- Playwright 的 `click()` 方法无法点击小红书的发布按钮
- 按钮是 `<xhs-publish-btn>` 自定义 Web Component

### 根因
小红书创作者平台使用 Web Component 封装了发布按钮，Playwright 的常规 `click()` 无法穿透 Shadow DOM。

### 修复
使用 `scrollIntoView` + 坐标定位方式：
```python
# 滚动到按钮可见
page.evaluate("document.querySelector('xhs-publish-btn').scrollIntoView()")
# 获取按钮坐标并点击 65% 位置（按钮中心偏右）
box = page.evaluate("""() => {
    const el = document.querySelector('xhs-publish-btn');
    const rect = el.getBoundingClientRect();
    return {x: rect.x + rect.width * 0.65, y: rect.y + rect.height * 0.5};
}""")
page.mouse.click(box['x'], box['y'])
```

### 教训
**自动化第三方网站时，Web Component 需要特殊处理**。`scrollIntoView` + 坐标点击是最通用的方案，但要注意坐标精度和页面滚动状态。

---

## 8. 前端认证流程对自动化截图的影响

### 症状
- 使用 Headless Browser（Playwright）截图时，页面被 OrganizationGate 组件遮挡
- 页面重定向到 `/login`，无法访问内部页面

### 根因
前端有两层认证守卫：
1. **AuthContext**：检查 `localStorage.token`，无则重定向到 `/login`
2. **OrganizationGate**：检查 `user.org_id`，无则显示全屏遮罩要求创建/加入企业

Headless Browser 是全新的浏览器实例，没有 localStorage 数据。

### 修复
在截图前注入完整的认证数据：
```javascript
// 1. 调用登录 API
const token = await fetch('/auth/wechat/login', ...).access_token;

// 2. 创建组织（确保 org_id 存在）
await fetch('/auth/organization/create', ...);

// 3. 获取最新用户信息
const meData = await fetch('/auth/me', ...);

// 4. 同时设置 token 和 user
localStorage.setItem('token', token);
localStorage.setItem('user', JSON.stringify({
    id: meData.user_id,
    org_id: meData.organization_id,
    org_name: meData.organization_name,
    role: meData.role,
    ...
}));
```

### 教训
**多层认证守卫增加了系统安全性，但也增加了自动化测试的复杂度**。提供 mock 登录入口或测试模式可以简化 E2E 测试。

---

## 总结

| # | 问题类型 | 影响范围 | 难度 |
|---|---------|---------|------|
| 1 | 认证 Token 格式 | 所有需要认证的 API | ⭐⭐ |
| 2 | 数据库 Enum 映射 | 数字员工 CRUD | ⭐⭐⭐ |
| 3 | 字符串模板冲突 | Mission 规划 | ⭐⭐ |
| 4 | 外部 API 失效 | Mission 规划 | ⭐ |
| 5 | 死代码残留 | Mission 规划 | ⭐ |
| 6 | 数据模型迁移 | 数字员工系统 | ⭐⭐⭐ |
| 7 | Web Component 自动化 | 小红书发布 | ⭐⭐ |
| 8 | 认证流程自动化 | E2E 测试/截图 | ⭐⭐ |
