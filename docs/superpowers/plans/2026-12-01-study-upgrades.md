# Study Upgrades Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** 在现有私有学习室实现重点课程周计划、PDF/Word课表导入、Word资料与原件阅读。
**Architecture:** 沿用Vinext/D1/R2。文件解析抽为共享模块，课表提取返回可编辑候选，不直接写课程；周计划新增按周目标参数。原件接口保持字节且支持Range，预览组件独立。
**Tech Stack:** TypeScript, React, unpdf, docx-preview, ZIP/XML parser, D1/R2.
**Spec:** docs/superpowers/specs/2026-12-01-study-upgrades.md

## Global Constraints
- 保持仅本人可见；所有记录/原件按owner授权。
- 单文件25MB，DOCX解压资源有上限；原件与解析文字分开保存。
- 没有可确认日期/时间不猜测；上传课表必须预览确认才写入。
- 每周任务合计不超预算；不以泛化规则冒充AI推荐。

## Review Focus
- 跨年/无年份/日期时间范围/重复课次不得误导入。
- 扫描PDF、损坏或压缩炸弹Word不得丢原件或耗尽资源。
- 原件Range/权限/文件名大小写、旧资料原件回填。
- 已完成任务、周一课程前一周预习、重点课程不挤掉必要课前准备。
- 上传与删课并发保持现有原子检查；计划覆盖必须确认。

### Task 1: Weekly priorities
**Files:** lib/domain.ts, lib/domain.test.ts, app/studio.tsx.
**Interfaces:** planWeek(workspace, weekStart, now?, {courseIds,goal,documents?}); weeklyFocus keyed by week.
- [ ] Tests first: targeted courses, shared budget, retained class preparations, invalid selection.
- [ ] Implement staged reading/explanation/application/review tasks with source references and focus metadata.

### Task 2: Files and original viewers
**Files:** lib/files.ts, lib/files.test.ts, app/api/documents routes, lib/store.ts, app/document-viewer.tsx.
**Interfaces:** parseFile(name, bytes) -> mime, pages, indexed, warning; document original endpoint.
- [ ] Tests first: DOCX text/table extraction, invalid archive, limits, document MIME and Range.
- [ ] Implement DOCX/DOC/PDF handling, original serving, PDF iframe and Word preview; original replacement only explicit safe seed check.

### Task 3: Timetable import
**Files:** lib/timetable.ts, lib/timetable.test.ts, app/api/timetable/route.ts, app/timetable-import.tsx.
**Interfaces:** parseTimetable(text) -> candidate rows + warnings; confirmation merges reviewed rows into workspace.
- [ ] Tests first: Chinese/ISO/English date formats, no-year requires selection, invalid dates, mixed courses and deduplication.
- [ ] Implement upload, original/parsed text, editable preview, course mapping and confirmed scheduling.

### Task 4: Verification and private publication
- [ ] Full domain tests, types, build; API smoke DOCX and PDF original byte/Range checks; browser confirm plan/import/reader.
- [ ] Fresh independent review, fix Important issues, source sync and private deployment on same URL; preserve existing schedule.

## Execution ruling
用户明确授权四项调整。沿用已确定的简单交互与私有发布方式，技术常规选择自行处理；不为此调用未授权的AI服务。
