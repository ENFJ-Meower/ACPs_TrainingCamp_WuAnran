# 债优盾小程序 P0 数据模型与接口契约

## 1. 文档目标

- 目标：冻结 P0 阶段的数据结构和最小接口集，支撑前后端并行开发
- 适用范围：`登录/用户`、`诊断`、`案件`、`工具计算`、`通知设置`
- 约束原则：字段可扩展但不随意变更语义；返回结构统一；错误可恢复

---

## 2. 通用约定

### 2.1 基础类型约定

- `id`: string（推荐雪花 ID / UUID）
- `datetime`: string（ISO8601，例：`2026-04-08T10:30:00+08:00`）
- `amount`: number（单位元，保留 2 位）
- `ratio`: number（0-1 小数或百分比，接口需固定一种）

### 2.2 枚举字典（P0）

- `RiskLevel`: `HIGH | MEDIUM | LOW`
- `CaseStatus`: `DRAFT | FOLLOWING | NEGOTIATING | LITIGATING | CLOSED`
- `DisputeStage`: `OVERDUE | NEGOTIATION | MEDIATION | LITIGATION | ENFORCEMENT`
- `AttachmentBizType`: `DIAGNOSIS | CASE`
- `AttachmentCategory`: `CONTRACT | VOUCHER | FINANCE | OTHER`
- `ReminderType`: `SYSTEM | NODE | COLLAB`

### 2.3 统一响应结构

```json
{
  "code": 0,
  "message": "ok",
  "traceId": "req_202604081030_abc",
  "data": {}
}
```

- `code = 0` 表示成功
- 非 0 表示失败，前端按错误码映射提示与恢复动作

### 2.4 分页结构

```json
{
  "list": [],
  "pageNo": 1,
  "pageSize": 20,
  "total": 86,
  "hasMore": true
}
```

---

## 3. 数据模型（P0）

## 3.1 User（用户）

```json
{
  "id": "u_001",
  "mobile": "13800000000",
  "nickname": "张三",
  "avatarUrl": "",
  "role": "CREDITOR",
  "companyName": "XX供应链有限公司",
  "notifySettings": {
    "system": true,
    "node": true,
    "collab": false
  },
  "createdAt": "2026-04-08T10:30:00+08:00",
  "updatedAt": "2026-04-08T10:30:00+08:00"
}
```

字段说明（核心）：
- `role`: P0 固定 `CREDITOR`（后续可扩展）
- `notifySettings`: 对应“我的-通知设置”

## 3.2 Diagnosis（诊断）

```json
{
  "id": "d_001",
  "userId": "u_001",
  "companyName": "XX贸易公司",
  "debtorName": "YY科技公司",
  "debtAmount": 1200000.00,
  "debtDueDate": "2026-01-15",
  "disputeStage": "NEGOTIATION",
  "description": "长期拖欠货款",
  "attachments": ["att_101", "att_102"],
  "status": "COMPLETED",
  "createdAt": "2026-04-08T10:30:00+08:00",
  "updatedAt": "2026-04-08T10:30:00+08:00"
}
```

## 3.3 DiagnosisReport（诊断报告）

```json
{
  "id": "dr_001",
  "diagnosisId": "d_001",
  "riskLevel": "HIGH",
  "riskScore": 82,
  "keyIndicators": [
    { "key": "逾期天数", "value": "85天" },
    { "key": "证据完整度", "value": "中等" }
  ],
  "actionSuggestions": [
    "优先补齐对账及催收凭证",
    "评估诉讼时效剩余窗口"
  ],
  "canCreateCase": true,
  "createdAt": "2026-04-08T10:35:00+08:00"
}
```

## 3.4 Case（案件）

```json
{
  "id": "c_001",
  "userId": "u_001",
  "sourceDiagnosisId": "d_001",
  "caseName": "YY科技货款追偿案",
  "status": "FOLLOWING",
  "riskLevel": "HIGH",
  "debtAmount": 1200000.00,
  "currentStrategy": "先谈判后诉讼",
  "nextAction": "3日内补齐证据目录",
  "lastFollowAt": "2026-04-08T12:00:00+08:00",
  "updatedAt": "2026-04-08T12:00:00+08:00",
  "createdAt": "2026-04-08T11:00:00+08:00"
}
```

## 3.5 CaseTimeline（案件进度）

```json
{
  "id": "ct_001",
  "caseId": "c_001",
  "nodeTitle": "发送律师函",
  "nodeDesc": "已向对方邮寄律师函并留存回执",
  "nodeDate": "2026-04-08",
  "operatorId": "u_001",
  "createdAt": "2026-04-08T12:05:00+08:00"
}
```

## 3.6 Attachment（附件）

```json
{
  "id": "att_101",
  "bizType": "DIAGNOSIS",
  "bizId": "d_001",
  "category": "CONTRACT",
  "fileName": "采购合同.pdf",
  "fileSize": 1024000,
  "fileType": "application/pdf",
  "fileUrl": "https://xxx",
  "uploadedBy": "u_001",
  "createdAt": "2026-04-08T10:20:00+08:00"
}
```

## 3.7 ToolCalcRecord（工具计算记录）

```json
{
  "id": "tc_001",
  "userId": "u_001",
  "toolType": "COST",
  "input": {
    "claimAmount": 1200000,
    "lawyerRate": 0.05,
    "otherCost": 12000
  },
  "result": {
    "estimatedCost": 72000,
    "estimatedNet": 1128000
  },
  "riskLevel": "MEDIUM",
  "createdAt": "2026-04-08T13:00:00+08:00"
}
```

---

## 4. 接口契约（P0 最小集）

> 前缀示例：`/api/v1`

## 4.1 登录与用户

### 1) 小程序登录

- `POST /auth/wx-login`

请求：
```json
{
  "code": "wx_login_code",
  "encryptedData": "",
  "iv": ""
}
```

响应：
```json
{
  "code": 0,
  "message": "ok",
  "data": {
    "token": "jwt_or_session_token",
    "expiresIn": 7200,
    "user": {
      "id": "u_001",
      "nickname": "张三",
      "companyName": "XX供应链有限公司"
    }
  }
}
```

### 2) 获取当前用户

- `GET /users/me`

### 3) 更新通知设置

- `PUT /users/me/notify-settings`

请求：
```json
{
  "system": true,
  "node": true,
  "collab": false
}
```

## 4.2 诊断与报告

### 4) 创建诊断

- `POST /diagnoses`

请求（核心字段）：
```json
{
  "companyName": "XX贸易公司",
  "debtorName": "YY科技公司",
  "debtAmount": 1200000,
  "debtDueDate": "2026-01-15",
  "disputeStage": "NEGOTIATION",
  "description": "长期拖欠货款",
  "attachmentIds": ["att_101", "att_102"]
}
```

响应：
```json
{
  "code": 0,
  "message": "ok",
  "data": { "diagnosisId": "d_001" }
}
```

### 5) 诊断列表

- `GET /diagnoses?pageNo=1&pageSize=20`

### 6) 诊断详情（含报告）

- `GET /diagnoses/{diagnosisId}`

响应 `data` 建议包含：
- `diagnosis`（基础信息）
- `report`（风险等级、指标、建议）

### 7) 保存报告（P0 可选，若自动生成可不开放）

- `POST /diagnosis-reports`

## 4.3 案件

### 8) 从诊断创建案件

- `POST /cases`

请求：
```json
{
  "sourceDiagnosisId": "d_001",
  "caseName": "YY科技货款追偿案",
  "currentStrategy": "先谈判后诉讼"
}
```

### 9) 案件列表（筛选）

- `GET /cases?status=FOLLOWING&riskLevel=HIGH&pageNo=1&pageSize=20&sortBy=updatedAt&order=desc`

### 10) 案件详情

- `GET /cases/{caseId}`

响应 `data` 建议包含：
- `caseInfo`
- `timeline[]`
- `attachments[]`

### 11) 新增案件进度节点

- `POST /cases/{caseId}/timeline`

请求：
```json
{
  "nodeTitle": "发送律师函",
  "nodeDesc": "已邮寄并回执",
  "nodeDate": "2026-04-08"
}
```

## 4.4 附件上传

### 12) 获取上传凭证（直传云存储）

- `POST /attachments/upload-token`

请求：
```json
{
  "bizType": "DIAGNOSIS",
  "bizId": "d_001",
  "category": "CONTRACT",
  "fileName": "采购合同.pdf",
  "fileType": "application/pdf"
}
```

### 13) 上传完成回调登记

- `POST /attachments/commit`

请求：
```json
{
  "bizType": "DIAGNOSIS",
  "bizId": "d_001",
  "category": "CONTRACT",
  "fileName": "采购合同.pdf",
  "fileSize": 1024000,
  "fileUrl": "https://xxx"
}
```

## 4.5 法律工具

### 14) 成本计算

- `POST /tools/cost-calc`

请求：
```json
{
  "claimAmount": 1200000,
  "lawyerRate": 0.05,
  "otherCost": 12000
}
```

响应：
```json
{
  "code": 0,
  "message": "ok",
  "data": {
    "estimatedCost": 72000,
    "estimatedNet": 1128000,
    "tips": ["结果仅供决策参考"]
  }
}
```

### 15) 时效计算

- `POST /tools/limitation-calc`

请求：
```json
{
  "debtDueDate": "2024-04-01",
  "lastDemandDate": "2025-01-10",
  "limitationYears": 3
}
```

响应：
```json
{
  "code": 0,
  "message": "ok",
  "data": {
    "remainingDays": 356,
    "riskLevel": "LOW",
    "riskText": "时效充足，建议持续留痕催收"
  }
}
```

---

## 5. 错误码建议（P0）

- `0`: 成功
- `40001`: 参数校验失败（前端提示具体字段）
- `40101`: 未登录或登录态过期（跳转登录）
- `40301`: 无权限访问该资源
- `40401`: 资源不存在
- `40901`: 状态冲突（例如重复创建案件）
- `41301`: 附件过大
- `41501`: 附件类型不支持
- `42901`: 请求过于频繁
- `50001`: 服务内部错误

---

## 6. 前后端联调规则

- 必填校验双端一致：前端拦截 + 后端兜底
- 时间字段统一时区：默认 `Asia/Shanghai`
- 枚举值只传英文码，展示文案前端字典映射
- 列表接口统一分页结构，避免每页单独适配
- 风险等级颜色只在前端映射，不在接口返回色值
- 上传流程两步走：`upload-token -> commit`，确保可追踪

---

## 7. 待业务确认（冻结前）

- 成本计算器公式与默认参数是否最终冻结
- 时效计算是否区分债权类型（普通诉讼/仲裁等）
- 案件状态流转是否允许跨级跳转
- 诊断报告 `riskScore` 的评分区间与阈值
- 附件大小与类型白名单（建议先定：pdf/doc/docx/xls/xlsx/jpg/png）
