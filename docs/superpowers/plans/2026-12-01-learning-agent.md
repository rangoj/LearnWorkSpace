# Learning Agent Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [x]`) syntax for tracking.

**Goal:** 发布个人私有课程学习空间，支持资料、周计划、学习与实践记录和可接通的真实AI。
**Architecture:** Vinext/React frontend, authenticated API routes, Cloudflare D1 workspace and document records, R2 originals. Domain functions isolate planning and learning evidence; model and mail remain server integrations with truthful configuration states.
**Tech Stack:** TypeScript, React, Vinext, D1, R2, Node test runner.
**Spec:** docs/superpowers/specs/2026-12-01-learning-agent-design.md

## Global Constraints
- 单用户私有站点，每条数据库记录按身份授权。
- 周预算默认30小时，所有课程共享；计划不得超过预算或可用时段。
- 不伪造模型输出、来源、课表或学习证据；待配置服务明确提示。
- 资料、笔记、成果和记录持久化，提供导出与删除。

## Review Focus
- 空课表、跨周课程和过期课次：不安排虚假课前任务。
- 并发写入：版本冲突不得覆盖已有记录。
- PDF无文字、过大或损坏：错误明确且不误报导入成功。
- 未登录或跨用户文件ID：拒绝访问。
- 重复生成与通知：不重复创建任务，渠道未配置不称启用。

### Task 1: Domain and persistence
**Files:** lib/domain.ts, lib/domain.test.ts, db/schema.ts, lib/store.ts, app/api/workspace/route.ts
**Interfaces:** planWeek(state, weekStart), validateState(state), retrieve(question, documents).
- [x] Write and run failing tests for budget, availability, evidence, citations and validation.
- [x] Implement domain, schema, authenticated optimistic workspace APIs; run tests.

### Task 2: Course documents and learning services
**Files:** app/api/documents/route.ts, app/api/documents/[id]/route.ts, app/api/coach/route.ts, lib/coach.ts
**Interfaces:** authenticated document import/download/delete, structured coach results with source references.
- [x] Add failing retrieval and upload validation tests.
- [x] Implement PDF/text extraction, R2 files, source-based search, model configuration checks, expense quota, practice/evidence saves.
- [x] Run tests and generate migrations.

### Task 3: Product interface
**Files:** app/page.tsx, app/studio.tsx, app/globals.css, app/layout.tsx
- [x] Implement dashboard, courses, documents, working coach, knowledge notes, practice, schedule and settings.
- [x] Wire real saves, search, plan confirmation, completion, actual time, export/delete, ICS reminders and truthful integration states.
- [x] Verify desktop and mobile manually; fix observed issues.

### Task 4: Notifications, verification and publication
**Files:** app/api/reminders/route.ts, lib/reminders.ts, tests, README.md
- [x] Test reminder deduplication/configuration and run full domain, type and build checks.
- [x] Review full implementation, fix material issues.
- [x] Sync source, package, publish private Site, verify deployment and handoff URL with configuration limits.

## Execution ruling
User approved PRD and explicitly asked to build. Proceed inline with reversible implementation and private publication authorized by Sites workflow; no additional permission round. Provider credentials and email destination remain user configuration, never guessed.

## Verification ledger
- User chose to defer AI after existing key failed a bounded401check. Removed hosted OPENAI_API_KEY; no newkey requested.
- 16 domain/coach/reminder tests pass; TypeScript check and production build pass.
- 11 local API assertions pass including real PDF extraction and exact R2 roundtrip.
- Independent review found no Critical; one upload/delete race fixed with atomic final insertcondition and delete ordering, then reviewer rechecked.
- Desktop and phone layout inspected; browser source-page navigation verified.

- Final boundary regression: framework multipart default1MiB blocked18MBPDF before API routing. Configured26MB framework envelope with25MB endpoint limit;158-page18MBPDF extraction, original roundtrip and deletion checks pass. Persistent local regression: tests/api_upload_smoke.py.
- Private deployment and linked daily08:00Asia/Shanghai schedule verified; first scheduled occurrence2026-12-02, not yet executed.
