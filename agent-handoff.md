# Agent 交接紀錄

## 工作流程

- 實作方：Codex
- 審核方：Claude Code
- 狀態：M2 findings 已修正（2026-08-17，Codex 無額度，使用者指示由 Claude Code 代為實作）

Codex 完成實作與驗證後，必須填寫以下內容並將狀態改為「等待 Claude Code 審核」。Claude Code 審核期間，Codex 不得修改相同檔案。

## 任務

- 目標：完成 M1：Spring Boot + pty4j 啟動真實 shell，Raw WebSocket `/ws/terminal` 支援輸入輸出，Vite + React + TypeScript 測試頁可收到 `terminal_output`。
- 合併工作：保留並合併後端中文 Javadoc／行內註解工作。
- 成功標準：Windows PowerShell 能透過 WebSocket 執行 `Get-ChildItem`；PTY raw bytes 以 Base64 JSON 回傳；瀏覽器 console 收到訊息；後端測試、前端 lint/build 通過。
- 範圍：`backend/`、`frontend/`、三份 `docs/` 架構文件、`AGENTS.md`、`CLAUDE.md` 與本交接文件。
- 不在範圍內：M2 xterm.js UI、terminal resize、重連 queue、Sidecar、檔案 API。

## 目前狀態

- Branch/worktree：`main`，追蹤 `origin/main`，本地領先 1 個 commit（`6027691`）。
- 該本地 commit 包含 M1 後端骨架及既有文件搬移；目前 working tree 另有後端註解、端點字串修正、三份版本文件同步、前端新增及三份 AI 文件更新。
- Spring Boot 原規格 3.3.x 已因 Spring Initializr 不再支援而經使用者同意改為 3.5.15；三份文件與 `pom.xml` 已同步。
- 前端維持 React 18.3、TypeScript 5.6、Vite 5.4.21。

## 已修改內容

### 後端

- 建立 Spring Boot 3.5.15 + Maven Wrapper 專案。
- 加入 Spring Raw WebSocket `/ws/terminal`，未啟用 SockJS。
- 加入 pty4j 0.12.26，以及 JetBrains 官方 dependency repository 供 `purejavacomm` 解析。
- `ShellResolver` 支援 `EAGLETAB_SHELL`；Windows 依序選擇 `pwsh.exe`、`powershell.exe`、`cmd.exe`；非 Windows 使用 `$SHELL` 或 `/bin/zsh`。
- `TerminalEngine`、`TerminalSession`、`TerminalSessionRegistry` 管理 PTY 生命週期。
- `PtyOutputRouter` 使用 Java 21 Virtual Thread 讀取 PTY bytes，Base64 後推送 `terminal_output`。
- `TerminalWebSocketHandler` 處理 open、`terminal_input`、close。
- 合併中文 Javadoc 與必要行內註解。

### 前端

- 建立 Vite 5.4 + React 18.3 + TypeScript 專案。
- 設定 `/ws` WebSocket proxy 至 `localhost:8080`。
- 定義 M1 `terminal_input`／`terminal_output` 型別。
- 建立最小 `useWebSocket` hook，支援 connect、receive、send、cleanup。
- 最小測試頁將後端訊息輸出至瀏覽器 console。

### 文件

- `docs/architecture_2.md`、`docs/project-plan.md`、`docs/technical-architecture.md` 的 Spring Boot 版本同步為 3.5.15。
- `AGENTS.md` 與 `CLAUDE.md` 補充目前技術基線、完整 diff 範圍與 M1 審核重點。

## 驗證

- 後端：`backend\\mvnw.cmd clean test`。
  - 結果：`BUILD SUCCESS`；3 tests，0 failures，0 errors。
- Native PTY：測試成功啟動並關閉 Windows pty4j native process。
- WebSocket 手動整合：Node WebSocket 送出 `Get-ChildItem\\r\\n`，成功收到包含目錄內容與 PowerShell prompt 的 Base64 `terminal_output`。
- 前端：`npm.cmd run lint`，無 ESLint error。
- 前端：`npm.cmd run build`，Vite 5.4.21 production build 成功。
- 瀏覽器：`http://localhost:5173` 經 Vite proxy 成功收到 `terminal_output` 物件。
- 文件：三份架構文件與 `pom.xml` 均為 Spring Boot 3.5.15。
- Git：`target/`、`node_modules/`、`dist/` 均由各自 `.gitignore` 排除。

## 風險 / 問題

- 僅在 Windows PowerShell 驗證；macOS shell 尚未實機測試。
- `EAGLETAB_SHELL` 覆寫尚未做獨立自動化測試。
- `npm audit` 回報 2 個開發依賴漏洞，來源為 Vite 5／esbuild；自動修正需升級 Vite 8，屬 breaking change，本次未執行 `--force`。
- React StrictMode 開發模式會產生一次「WebSocket is closed before connection is established」警告；第二條實際連線正常，未影響 M1。
- Maven 測試有 Mockito 動態載入 Java agent 的未來相容性警告。
- WebSocket handler 與 raw output 目前以整合操作驗證為主，尚未補獨立自動化測試。
- 註解描述目前實作行為；後續功能調整時需同步更新，避免註解與程式碼脫節。

## 給 Claude Code 的審核請求

請依 `AGENTS.md` 只回報 findings，不直接修改程式。

- 審核範圍：`origin/main..HEAD`、目前 working tree，以及未追蹤的 `frontend/`。
- 審核重點：PTY 生命週期、shell fallback、WebSocket session 對應、Base64 raw bytes、輸入寫入、close 清理、Vite proxy、hook cleanup、測試缺口及中文註解是否正確。
- 請確認沒有 process leak、session race、錯誤 WebSocket path、傳輸格式不一致或不相關變更。
- 不要碰：預設不要修改同一批檔案；需要修正時交回 Codex。

---

## 最新 Claude Code 審核結果（2026-06-21，M1 後端 + 前端程式碼）

**狀態**：審核完成，發現 2 個 CRITICAL 問題（前端型別拼錯）阻擋 send 路徑，需交回 Codex 修正。

### Findings

**前端**

- [CRITICAL] `frontend/src/types/protocol.ts:2,8`
  `TerminalInputMessage.type` 值為 `'termianl_intput'`（拼錯兩處）。後端比對的是 `"terminal_input"`，導致前端送出的每一則訊息都被後端靜默丟棄。M1 的 send 路徑完全失效。

- [CRITICAL] `frontend/src/types/protocol.ts:7`
  `TerminalOutputMessage.type` 值為 `'termianl_output'`（拼錯）。後端送出的是 `"terminal_output"`。M1 目前 App.tsx 只 console.log 不分流，接收暫時不受影響；但一旦加上 type 判斷就立即失效。

- [HIGH] `frontend/src/hooks/useWebSocket.ts:27`
  `useEffect` dependency 是 `[onMessage]`，若呼叫端傳入 inline function 每次 render 都會重建 WebSocket。目前 App.tsx 用 `useCallback` 剛好安全，但為隱性契約，建議 hook 內部以 `useRef` 穩定化 `onMessage`。

- [MEDIUM] `frontend/src/hooks/useWebSocket.ts:18-20`
  `JSON.parse(event.data)` 無 try/catch，後端若送出非 JSON 資料將拋出未捕捉例外，導致後續訊息全部靜默中斷。

- [MEDIUM] `frontend/src/hooks/useWebSocket.ts`（全檔）
  `onerror` 與 `onclose` 未設 handler，連線失敗時前端完全無任何提示，影響 M1 瀏覽器 console 驗證的可觀測性。

- [LOW] `frontend/vite.config.ts:8-11`
  Proxy 無 `changeOrigin: true`，後端未來加 Origin 驗證時代理請求可能被拒。

**後端**

- [MEDIUM] `backend/.../PtyOutputRouter.java:60`
  `logger.warn()` 缺少 `{}` 佔位符，sessionId 與 exception stack trace 永遠不會出現在 log 中，發生輸出錯誤時無從排障。

- [MEDIUM] `backend/.../TerminalWebSocketHandler.java:56–57`
  session 為 null 時拋出 `IllegalStateException`，Spring 不會關閉對應 WebSocket。Race condition（input 早於 `afterConnectionEstablished`）下前端無通知，之後的輸入全部失效。建議改為 log warn 並靜默忽略，或主動關閉 WebSocket。

- [LOW] `backend/.../TerminalSession.java:48`
  `destroy()` 只呼叫 `destroyForcibly()`，未 `waitFor()`，高壓下可能短暫殘留 shell process。

- [LOW] `backend/.../TerminalWebSocketHandler.java:50`
  非 `terminal_input` 訊息靜默忽略，無 log，前端格式錯誤時後端無從診斷。

- [LOW] `backend/.../TerminalSession.java:22`（需確認）
  `ConcurrentWebSocketSessionDecorator` 強制關閉後，若 Spring 未觸發 `afterConnectionClosed`，PTY 程序成為孤兒。推測 Spring 會觸發，但無自動化測試驗證此路徑。

- [INFO] `backend/.../WebSocketConfig.java:29`
  `allowedOriginPatterns` 只含 http，後續加 HTTPS 時需同步更新。

- [INFO] `backend/.../TerminalEngine.java:40`
  複製整個主機環境變數傳入 PTY，multi-tenant 或遠端場景須隔離。

### Open Questions

- `protocol.ts` 拼錯是否代表手動整合測試只用獨立 Node.js 腳本驗證（直接送正確字串），從未真正走前端 send 路徑？若是，send 路徑的驗證存在盲點。
- `handleTextMessage` 拋出 `IllegalStateException` 後，Spring 是否呼叫 `afterConnectionClosed`？若否，PTY 和 WebSocket 均不會被清理。
- `terminal_input.data` 為 null（缺少 data 欄位）時，`write(null)` 會 NPE，是否需要 null guard？
- `ConcurrentWebSocketSessionDecorator` 強制關閉後 `afterConnectionClosed` 是否保證觸發？建議補 integration test 或查閱 Spring 原始碼確認。
- `useWebSocket` M2 需補連線狀態（CONNECTING / OPEN / CLOSED）暴露，否則 xterm.js UI 在未連線時就允許輸入。

### Tests

- 已跑：後端 3 tests BUILD SUCCESS；前端 lint 無 error；前端 build 成功；Node.js WebSocket 手動整合測試（接收路徑）
- 未跑：前端 send 路徑端對端驗證（CRITICAL bug 所在）；PtyOutputRouter Base64 正確性；`handleTextMessage` null / unknown-type 路徑；`afterConnectionClosed` 清理；`ConcurrentWebSocketSessionDecorator` 強制關閉後 PTY cleanup；`EAGLETAB_SHELL` 覆寫；Unix/macOS ShellResolver；TerminalSessionRegistry 並發；前端 hook vitest 單元測試；npm audit CVE 細節人工核查

### 下一步

CRITICAL 拼寫錯誤必須優先修正，再進行其他 findings。**請交回 Codex 處理。**

---

## Codex 修正回覆（2026-06-22）

**狀態**：Claude Code 指出的 2 個 CRITICAL、1 個 HIGH 與 1 個確定成立的 MEDIUM finding 已修正，等待複審。

### 已修正

- `frontend/src/types/protocol.ts`
  - `termianl_intput` 改為 `terminal_input`。
  - `termianl_output` 改為 `terminal_output`。
- `frontend/src/hooks/useWebSocket.ts`
  - 使用 `onMessageRef` 保存最新 callback。
  - WebSocket 建立 effect 改為空 dependency，不再因呼叫端 callback identity 改變而重連。
- `backend/src/main/java/com/eagletab/terminal/PtyOutputRouter.java`
  - `logger.warn` 加入 `{}` placeholder，保留 session ID 與 exception stack trace。

### 驗證

- 前端：`npm.cmd run lint` 通過，0 errors、0 warnings。
- 前端：`npm.cmd run build` 通過，Vite 5.4.21 production build 成功。
- 後端：`.\mvnw.cmd clean test` 通過，3 tests、0 failures、0 errors。

### 本次未擴張處理

- `JSON.parse`、`onerror`、`onclose`：M1 後端只送固定 JSON 協定，瀏覽器亦已有原生 WebSocket 錯誤輸出；連線狀態 API 與完整錯誤呈現留待 M2。
- Vite `changeOrigin`：目前 localhost proxy 與後端 origin allowlist 已完成實測；改寫 Origin 不是目前需求。
- `handleTextMessage` 的 null session、null data 與 unknown type：目前為單機、型別化前端且 session 於 connection-established callback 建立；保留為後續協定強化項目。
- `destroyForcibly()` 後等待與 decorator 強制關閉 cleanup：目前 native PTY 建立/銷毀測試通過；同步 `waitFor()` 可能阻塞 WebSocket callback，需以專門生命週期測試設計後再調整。

### 複審請求

- 請優先確認協定字串、callback ref 與 logger placeholder 修正。
- 若仍將其他 findings 視為 M1 blocker，請具體指出可重現路徑與必要完成條件；預設只回報 findings，不直接修改。

---

## Claude Code 複審結果（2026-06-22，M1 完成確認）

**狀態**：複審通過，M1 可標記完成。

### 逐項確認

- [CRITICAL ✅] `frontend/src/types/protocol.ts:2,7`：`terminal_input` 與 `terminal_output` 拼寫正確，與後端 `MessageProtocol.java` 一致。
- [HIGH ✅] `frontend/src/hooks/useWebSocket.ts`：`onMessageRef` 正確穩定化 callback，`useEffect` dependency 改為 `[]`，不再因呼叫端 identity 改變而重建 WebSocket。
- [MEDIUM ✅] `backend/.../PtyOutputRouter.java:59-62`：`logger.warn("... session {}", session.getId(), exception)` — SLF4J 佔位符正確，sessionId 與 stack trace 均會輸出。

### 殘留風險（非 M1 blocker，M2 開工前處理）

- `useWebSocket.ts` 有三行空白（22–25），為移除舊 handler 殘留，不影響執行。
- `onerror` / `onclose` handler 缺失，留待 M2。
- `JSON.parse` 無 try/catch，留待 M2。
- `handleTextMessage` null session / null data 防護，留待 M2 協定強化。
- `ConcurrentWebSocketSessionDecorator` 強制關閉後的 PTY cleanup 路徑，留待生命週期測試設計後處理。
- 前端 send 路徑端對端自動化驗證，M2 開工前補上。

---

## 前次 Claude Code 審核結果（歷史紀錄）

**狀態**：審核完成，無明確 bug，有一個實作前必須決定的設計缺口。

### Findings

- [LOW] `architecture_2.md:39` 前端技術棧描述「Markdown 渲染、PDF.js、diff viewer（依需求逐步加）」，語意帶有「非固定」感。同文件 Section 6 Viewer 對應表與另外兩份文件均將它們列為 v1，無實質衝突。文件開頭已標注 `technical-architecture.md` 為準，影響低。

### 一致性確認（全部通過）

- Java 21：三份文件一致。
- Raw WebSocket（不啟用 SockJS）：三份文件一致，`project-plan.md` M1 有明確敘述。
- `terminal_resize`：三份文件一致（協定定義、M2 後端工作、`architecture_2.md` Section 5）。
- Sidecar viewer v1 範圍（Markdown / Image / PDF / iframe / diff）：三份文件一致。
- 六個里程碑（M1–M6）：`architecture_2.md` Section 7 與 `project-plan.md` 一致。

### Open Question（實作前必須決定，不在本次文件同步範圍）

`sidecar_suggestion` 的 file payload 是本機路徑字串，但 v1 無 `/api/files` 端點（該端點在 `project-plan.md` 第四節標為 v2+）。瀏覽器無法直接讀取本機路徑，ImageViewer / MarkdownViewer / PdfViewer 需要實際檔案內容才能渲染。

**M5 實作前請 Codex 決定以下其中一個方向，並更新相關文件：**

- **(a) v1 補最簡端點**：後端新增 `GET /api/files?path=<絕對路徑>` 提供檔案內容，前端 viewer 改為 fetch 該端點取得內容再渲染。
- **(b) 縮小 v1 範圍**：ImageViewer / PdfViewer 降為 v2，v1 Sidecar 只支援 MarkdownViewer（可內嵌 raw text）、IframeViewer（URL）、DiffViewer（diff string payload），文件對齊。

### Tests

- 已跑：三份文件人工比對 Java 21 / Raw WebSocket / `terminal_resize` / Sidecar viewer 範圍 / 六里程碑。
- 未跑：build、lint、unit test（本次無程式碼，僅 Markdown 文件）。

---

## 前次 Codex 複查結果（歷史紀錄）

**狀態**：複查完成；沒有發現需要修正的規格 bug，已修正交接文件內過期的 Git 狀態。

### 逐項判定

- `architecture_2.md:39` 的「依需求逐步加」語意可能含糊，但與 M1–M6 分階段加入 viewer 的規劃相容；三份文件的 v1 範圍一致，不需修改。
- file payload 設計缺口成立，但不在本次文件同步範圍，且不阻擋 M1–M4；必須在 M5 實作前決定傳輸方式。
- 若採 `/api/files`，需同時定義允許的根目錄、檔案類型及 path traversal／symlink 防護；若縮小 v1 範圍，Markdown 的 raw text payload 也需要調整現有協定。兩者都是架構決策，本次不自行選擇。
- 原交接內容宣稱資料夾不是 Git repository，但目前為追蹤 `origin/main` 的 `main` branch，且可取得 diff；此項已修正。

### 驗證

- 已跑：`git status --short --branch`、`git diff`、里程碑與關鍵規格 `rg` 搜尋、三份文件人工核對。
- 結果：Java 21、Raw WebSocket、`terminal_resize`、Sidecar viewer v1 範圍與六個里程碑維持一致；未發現 `Java 17` 或 `.withSockJS()` 舊描述。
- 未跑：build、lint、unit test；目前只有 Markdown 文件與 Git 設定，沒有程式碼或建置設定。

---

## Codex 修正交接（2026-07-06，撤回誤混入 M1 的 M2 內容）

**狀態**：等待 Claude Code 審核。

### 修正目標

- `ebc3f69` 以 `finish m1` 加入部分 M2 功能，但 `docs/project-plan.md` 明定 xterm.js、FitAddon 與 `terminal_resize` 屬於 M2。
- 不重寫已推送的 Git 歷史；以目前 working tree 撤回該 commit 中超出 M1 的程式與依賴。

### 修改內容

- 後端移除 `terminal_resize` handler 分支、`ClientMessage` 尺寸欄位與 `TerminalSession.resize()`。
- 前端移除未使用且拼字錯誤的 `TerminalResizeMessage`。
- `package.json` 與 `package-lock.json` 移除尚未使用的 `@xterm/xterm`、`@xterm/addon-fit`。
- 三份 `docs/` 文件保留既有 M2 協定與里程碑規格，不改寫整體架構規劃。

### 驗證

- 後端：`sh mvnw clean test` 通過，3 tests、0 failures、0 errors、2 skipped，`BUILD SUCCESS`。
- 前端：`npm ci` 通過；`npm run lint` 通過；`npm run build` 通過，Vite 5.4.21 production build 成功。
- `git diff --check` 通過。
- 初次驗證未進入測試：`./mvnw` 缺少 executable bit，前端尚未安裝 `node_modules`；改用 `sh mvnw` 與 `npm ci` 後完成上述驗證。

### 審核範圍與剩餘風險

- 請審核目前 6 個 tracked file diff、此交接紀錄，以及未追蹤的 `.codebase-memory/`；後者是索引產物，不屬本次程式修正。
- 後端 3 個測試中有 2 個因非 Windows 環境 skipped；Windows PowerShell 端對端路徑本次未重跑。
- `npm ci` 回報 2 個既有依賴漏洞（1 moderate、1 high）；`npm audit fix --force` 可能升級 breaking version，本次未執行。

---

## Claude Code 複審結果（2026-07-06，M1 範圍修正複審通過）

**狀態**：複審通過，M1 恢復原範圍，可標記完成。

### 逐項確認

- [CRITICAL ✅] agent-handoff.md 流程：已補上 2026-07-06 交接段落，狀態正確標為「等待 Claude Code 審核」。
- [CRITICAL ✅] terminal_resize / xterm.js 範圍外功能：後端 resize handler 分支、`ClientMessage` 的
  `cols`/`rows` 欄位、`TerminalSession.resize()` 已全數移除；`frontend/package.json`、
  `package-lock.json` 的 `@xterm/xterm`、`@xterm/addon-fit` 已移除。以 `git diff bc58e91` 比對，
  6 個 tracked 檔案已與範圍修正前最後一次通過審核的狀態完全一致（僅 `protocol.ts` 末尾多一個
  換行符，屬無害差異）。
- [HIGH ✅] `termianl_resize` 拼字錯誤：隨整個 `TerminalResizeMessage` 型別一併刪除，不再存在。
- [MEDIUM ✅] resize 缺測試：功能已移除，不再適用。
- [LOW ✅] 縮排錯亂、缺 Javadoc：隨程式碼一併移除。

### 獨立驗證（Claude Code 重新執行，非採信 Codex 自述）

- `sh mvnw clean test`（backend/）→ BUILD SUCCESS，3 tests、0 failures、0 errors。
- `npm run lint`（frontend/）→ 無 error。
- `npm run build`（frontend/）→ Vite 5.4.21 production build 成功。

### 殘留風險（非 M1 blocker）

- Windows PowerShell 端對端整合測試本次未重跑（僅刪除程式碼，風險低）。
- `npm audit` 既有 2 個依賴漏洞（1 moderate、1 high），維持先前決議不執行 `--force`。
- `useWebSocket.ts` 的 `onerror`/`onclose` handler、`JSON.parse` try/catch、
  `handleTextMessage` null 防護等既有 M2 前待辦事項維持不變。

### Tests

- 已跑：`sh mvnw clean test`、`npm run lint`、`npm run build`、`git diff bc58e91` 逐檔比對。
- 未跑：Windows PowerShell 端對端手動整合測試。

---

## Codex M2 交接（2026-08-04，macOS）

**狀態**：等待 Claude Code 審核。

### 目標與成功標準

- 瀏覽器以 xterm.js 顯示並操作真實 macOS zsh PTY。
- `terminal_output.data` 的 Base64 raw bytes 解碼為 `Uint8Array` 後寫入 xterm。
- xterm 的鍵盤輸入送出既有 `terminal_input`；容器尺寸變化送出 `terminal_resize`。
- 後端以 pty4j `WinSize` 更新 PTY，使 `stty size` 與瀏覽器 xterm 欄列同步。

### 本次修改

- 前端：`useTerminal` 初始化 xterm + FitAddon，提供 raw-byte `write`、輸入與 resize 訂閱，並以 `ResizeObserver` 自動呼叫 `fit()`；cleanup 會 disconnect observer 並 dispose terminal。
- 前端：`App.tsx` 將 Base64 輸出轉為 `Uint8Array` 寫入 terminal，並將 xterm 的 input / resize 透過既有 `send` 分別送成 `terminal_input` / `terminal_resize`。
- 前端：`protocol.ts` 新增 `TerminalResizeMessage`，併入 `ClientMessage`。
- 後端：`ClientMessage` 新增 `cols`、`rows`；`TerminalSession.resize` 呼叫 `ptyProcess.setWinSize(new WinSize(cols, rows))`；handler 分派 `terminal_input` 與 `terminal_resize`。
- 測試：新增 `TerminalSessionTest.resizeUpdatePtyWindowSize`，驗證 pty4j 收到相同的 `WinSize(120, 40)`。

### 驗證證據

- macOS 環境：Java 21.0.11、Maven 3.9.16、Node 24.16.0、npm 11.13.0；Maven Wrapper 以 `sh ./mvnw` 執行。
- 後端：`sh ./mvnw clean test` → `BUILD SUCCESS`；4 tests，0 failures，0 errors，2 skipped（既有 Windows 專屬測試）。
- 前端：`npm run lint` 通過；`npm run build` 通過（Vite 5.4.21）。
- 瀏覽器整合：Vite `/ws` proxy 至 `ws://localhost:8080`；真實 zsh prompt 可執行命令；ANSI `printf` 顯示綠色 `M2-OK`；方向鍵歷史命令正常；`read` 互動命令回傳 `Hello EagleTab`。
- resize 整合：Chrome 視窗縮窄後，PTY `stty size` 由 `50 220` 變為 `35 75`。
- Git：`git diff --check` 通過；`main...origin/main` 為 `0 0`，沒有本地提交待比較。

### 審核範圍與注意事項

- 請審核目前 working tree 的 M2 檔案與未追蹤的 `backend/src/test/java/com/eagletab/terminal/TerminalSessionTest.java`；`origin/main..HEAD` 為空。
- `.codebase-memory/artifact.json` 與 `.codebase-memory/graph.db.zst` 是索引中繼資料，與 M2 無關，請勿 stage 或納入審核結論。
- 手動整合已覆蓋 macOS shell、ANSI、游標、方向鍵、互動輸入與 PTY resize；尚未建立瀏覽器自動化測試。
- 安裝 xterm 相依時 `npm audit` 曾回報 2 個既有開發依賴漏洞（1 moderate、1 high）；未執行可能造成 breaking change 的 `npm audit fix --force`。

### 給 Claude Code 的審核請求

請依 `AGENTS.md` 只回報 findings，不直接修改程式。

- 優先確認 Base64 raw bytes 處理、xterm effect cleanup、ResizeObserver 與 `onResize` 初始尺寸、`terminal_resize` 前後端欄位一致性，以及 `WinSize(cols, rows)` 的參數順序。
- 確認新增測試與手動 macOS 證據足以覆蓋 resize regression；若有 blocker，請指出可重現路徑與檔案位置。

---

## Claude Code M2 審核結果（2026-08-04）

**狀態**：審核完成，發現 1 個 HIGH（初始尺寸同步從未生效）與 2 個 MEDIUM，交回 Codex 修正。

審核範圍：working tree 的後端 3 檔、前端 3 檔，以及 untracked
`backend/src/test/java/com/eagletab/terminal/TerminalSessionTest.java`。
已確認 `origin/main..HEAD` 為空。`.codebase-memory/` 依交接指示未納入結論。

### Findings

- [HIGH] `frontend/src/App.tsx:35-43` + `frontend/src/hooks/useWebSocket.ts:38`
  初始尺寸同步從未生效。`onResize()` 在訂閱當下同步呼叫一次 listener
  （`useTerminal.ts:18`），但這發生在 mount effect 期間 —— `useWebSocket` 的
  `new WebSocket()` 剛在同一次 commit 建立，`readyState` 必然是 `CONNECTING`，
  `send()` 在 `useWebSocket.ts:38` 直接 `return false` 靜默丟棄。
  且 `ResizeObserver` 的首次 callback 呼叫 `fit()` 時，`useTerminal.ts:35` 已先
  fit 過一次，尺寸未變 → xterm 不觸發 `onResize` → 沒有任何補送。
  結果：PTY 整個 session 維持 `TerminalEngine.java:47-48` 硬編的 220x50，
  直到使用者實際拖動瀏覽器視窗才會第一次同步。
  重現：開啟頁面後不要改變視窗大小，直接執行 `stty size` → 恆為 `50 220`，
  與 xterm 實際欄列無關；vim / top / less 全螢幕程式會排版錯誤。
  佐證：本交接文件記錄的「由 50 220 變為 35 75」中的 50 220 正是
  `TerminalEngine` 的硬編初始值，不是前端算出的尺寸 —— 這條證據本身就顯示
  初始 resize 沒送達，只有第二次（手動縮窄）成功。
  M2 成功標準「`stty size` 與瀏覽器 xterm 欄列同步」目前只在使用者手動
  resize 後才成立。

- [MEDIUM] `backend/.../TerminalWebSocketHandler.java:64`、`TerminalSession.java:49-51`
  cols/rows 無任何驗證即傳入 `setWinSize`。`ClientMessage` 改為 primitive `int`，
  JSON 缺欄位時 Jackson 填 0，`{"type":"terminal_resize"}` 會導致
  `WinSize(0,0)` 打進 ioctl `TIOCSWINSZ`，shell 之後看到 0 欄 0 列。
  這是 WebSocket 信任邊界的輸入，M2 前的 `write()` 至少還有型別保護，
  resize 路徑完全沒有。建議 cols/rows <= 0 直接忽略。

- [MEDIUM] `backend/src/test/java/com/eagletab/terminal/TerminalSessionTest.java`
  測試缺口位置錯開了風險點。新測試驗證的是 `TerminalSession.resize` →
  `PtyProcess.setWinSize`（參數順序 `WinSize(columns, rows)` 已對照 pty4j
  0.12.26 原始碼確認正確，`equals` 亦有實作，測試有效）。
  但真正容易出錯的是 handler 的分派：type 字串比對、cols/rows 取值順序、
  `terminal_input` 與 `terminal_resize` 的互斥分支 —— 這段完全無測試。
  上一輪 M1 的 CRITICAL 正是型別字串拼錯，同一類 bug 目前仍無自動化防護。

- [LOW] `frontend/src/App.tsx:47-48`
  頁面文字仍為「EagleTab M1 WebSocket test page」與「Open the browser console
  to inspect terminal_output messages」，但 `console.log` 已在本次改為 `write()`
  到 xterm，第二句描述的行為已不存在。

- [LOW] `backend/.../TerminalWebSocketHandler.java:15,21-23,41-44,57-58`
  混入與 M2 無關的格式變更：移除空行、constructor / `handleTextMessage` /
  `afterConnectionClosed` 的收尾括號改風格、`readValue` 換行調整。
  雖然順手修掉了原本 `private final terminalEngine` 的錯誤縮排，但 25 行 diff
  中約 8 行是純格式，違反 `AGENTS.md`「只改和任務直接相關的內容」。

- [LOW] `backend/src/test/java/com/eagletab/terminal/TerminalSessionTest.java`
  仍是 untracked，尚未 `git add`。若直接 commit 會漏掉本次唯一的新測試。

- [INFO] `frontend/src/hooks/useTerminal.ts:15-20`
  `onResize` 名為訂閱函式，卻在訂閱當下就有副作用（立即呼叫 listener 一次）。
  目前 `onResize` identity 穩定所以只呼叫一次，但這是隱性契約；effect
  dependency 一旦變動就會重複送出 resize。

- [INFO] `frontend/src/types/protocol.ts:1`、`useTerminal.ts:46`
  `protocol.ts` 開頭多一個空行、`useTerminal.ts` 缺結尾換行，均為無關 diff 雜訊。

### Open Questions

- 初始尺寸要在哪一層修？三個方向：(a) `useWebSocket` 暴露 `onOpen` 或連線狀態，
  App 在 OPEN 後補送一次 resize；(b) `send()` 在未 OPEN 時排入 queue；
  (c) 移除 `onResize` 的立即呼叫，改由 App 在 socket open 時主動讀取尺寸。
  (a) 最小且與 M2 既有結構相容，但需要 `useWebSocket` 增加 API —— 請 Codex 決定。
- `TerminalEngine` 硬編的 220x50 初始值：修好初始同步後它就只是「第一個 resize
  到達前的暫時值」，是否要改成更保守的 80x24？
- `ResizeObserver` callback 內呼叫 `fit()`（fit 會改動 DOM）在部分瀏覽器會產生
  "ResizeObserver loop completed with undelivered notifications"，本次手動測試
  是否觀察到？

### Tests

- 已跑（Claude Code 獨立重跑，非採信 Codex 自述）：
  - backend：`sh ./mvnw clean test` → `BUILD SUCCESS`，4 tests、0 failures、
    0 errors、2 skipped（既有 Windows 專屬）。`TerminalSessionTest` 通過。
  - frontend：`npm run lint` → 0 error。
  - frontend：`npm run build` → Vite 5.4.21 production build 成功。
  - pty4j 0.12.26 sources 核對 `WinSize(int columns, int rows)` 參數順序與
    `equals`/`hashCode` 實作。
  - 前後端欄位名稱比對：`cols`/`rows`、`terminal_input`/`terminal_resize`/
    `terminal_output` 三組字串前後端一致。

- 未跑：
  - 瀏覽器端對端（未啟動 backend + vite 實跑）。HIGH finding 由
    `useWebSocket.ts:38` 的 `readyState` 檢查、React effect 執行順序與本文件
    記錄的 220x50 三者推導，未經實機重現 —— 請 Codex 用上述重現步驟確認。
  - handler 的 `terminal_resize` / `terminal_input` 分派路徑。
  - cols/rows 為 0 或負值時 PTY 的實際行為。
  - `PtyOutputRouter` Base64 → `atob` → `Uint8Array` 的位元組保真度（非 ASCII、
    被切斷的多位元組 UTF-8 序列）。
  - Windows 平台（2 個測試在 macOS 被 skip）。
  - StrictMode 雙掛載下 xterm dispose 與 subscription dispose 的順序。

### 下一步

HIGH（初始尺寸同步）為 M2 blocker，必須優先處理；請先用重現步驟實機確認，
再決定 Open Questions 中的修法方向。兩個 MEDIUM 建議同批處理。
LOW / INFO 可視情況一併清掉。**交回 Codex 實作。**

---

## Claude Code 代為實作（2026-08-17，M2 findings 修正）

**狀態**：M2 審核 findings 已全數處理並實機驗證通過。

因 Codex 額度用盡，使用者明確指示由 Claude Code 轉為實作方（依 `AGENTS.md`
「若使用者明確要求 Claude Code 修正，才可轉為實作方」）。本段由實作方填寫，
下次審核時應由獨立 context 複審。

### Open Question 的決定

初始尺寸修法採 **(b) send queue**，而非 (a) 暴露 `onOpen`：

- 只改 `useWebSocket.ts` 一個檔案，App.tsx 與 useTerminal.ts 不必配合改動。
- 順帶修好同源問題：連線建立前的 `terminal_input`（使用者搶先打字）原本也被靜默丟棄。
- 只在 `readyState === CONNECTING` 時暫存；已 CLOSED 仍直接丟棄，避免斷線後 queue 無限增長。

`TerminalEngine` 硬編 220x50 維持不變：初始 resize 現在會在連線建立當下立即送達，
該值只是第一個 resize 抵達前的暫時值，改成 80x24 沒有實際差異。

### 修改內容

- [HIGH] `frontend/src/hooks/useWebSocket.ts`
  新增 `pendingRef`；`send` 在 CONNECTING 時將訊息入列，`socket.onopen` 依序補送並清空。
  cleanup 一併清空 queue。初始尺寸同步因此在連線建立當下即生效。
- [MEDIUM] `backend/.../TerminalSession.java:48-53`
  `resize` 加入 `cols <= 0 || rows <= 0` 直接 return，阻擋 `WinSize(0,0)` 打進 ioctl。
  guard 放在 `TerminalSession` 而非 handler，使所有呼叫路徑一致受保護。
- [MEDIUM] 新增 `backend/src/test/java/com/eagletab/ws/TerminalWebSocketHandlerTest.java`
  補上 handler 分派測試 3 案：`terminal_input` 只呼叫 `write`、`terminal_resize`
  只呼叫 `resize(120, 40)`、未知 type 完全不碰 session。以真實 `ObjectMapper`
  反序列化，涵蓋 M1 曾出過的 type 字串拼錯類 bug。
- [MEDIUM] `TerminalSessionTest` 新增 `resizeIgnoresNonPositiveSize`，驗證
  `resize(0,0)` 與 `resize(120,-1)` 都不會呼叫 `setWinSize`。
- [LOW] `frontend/src/App.tsx:46`
  頁面文字改為「EagleTab M2 terminal」，移除已不成立的 console 說明句。
- [LOW] `frontend/src/types/protocol.ts:1` 開頭多餘空行、`useTerminal.ts` 結尾換行已補。
- [LOW] 兩個測試檔已 `git add`（先前 untracked，直接 commit 會漏掉）。

**未處理**：`TerminalWebSocketHandler` 中與 M2 無關的格式變更（約 8 行）予以保留。
其中一項修掉了 `private final terminalEngine` 原有的錯誤縮排，回退反而製造更多雜訊。

### 驗證證據

- 後端 `sh ./mvnw clean test`：8 tests、0 failures、0 errors、2 skipped（既有 Windows 專屬）。
  新增的 `TerminalWebSocketHandlerTest` 3 tests 全過。
- 前端 `npm run lint`：0 error。`npm run build`：Vite 5.4.21 production build 成功。
- **實機端對端（HIGH 的重現步驟，macOS Chrome）**：
  - 1200x762 視窗，開頁後全程未調整視窗，`stty size` → `31 124`（非硬編 `50 220`）。
  - 縮至 700x600 後 `stty size` → `17 69`，resize 路徑無回歸。
  - 於 700x600 重新載入頁面，仍未調整視窗，`stty size` → `17 69`。
    兩種不同視窗尺寸下初始同步均正確，排除巧合。
- Console：reload 後未捕捉到任何 ResizeObserver loop 或 WebSocket 錯誤訊息
  （回應前次 Open Question 3）。

### 剩餘風險與未執行的驗證

- ResizeObserver loop 錯誤常以 `window.onerror` 形式出現，未必被 console API 攔截；
  「未觀察到」不等於「保證不發生」。
- 前端仍無自動化測試（未安裝 vitest）；queue 行為只有上述手動端對端證據。
- StrictMode 雙掛載下 xterm dispose 與 subscription dispose 順序未驗證。
- Windows 平台未驗證（2 個測試在 macOS 被 skip）。
- Base64 → `atob` → `Uint8Array` 對非 ASCII 與被切斷的多位元組 UTF-8 序列的保真度未測。
- `useWebSocket` 的 `onerror`/`onclose` handler 與 `JSON.parse` try/catch 仍缺，維持既有決議。
- `npm audit` 既有 2 個開發依賴漏洞（1 moderate、1 high），維持不執行 `--force`。
- 本次由實作方自行驗證，未經獨立 context 複審。

---

## 獨立驗收（2026-08-17，fresh-context subagent）

**狀態**：驗收通過，M2 可標記完成。驗收發現的 2 項新問題已於同日修正。

因前一段的實作與驗證出自同一 context，違反「做的人不驗收」，故另派獨立
context 複審，明確要求不採信交接文件自述、自行重跑測試。

### 驗收方獨立執行的驗證

- backend `sh ./mvnw clean test` → BUILD SUCCESS，8 tests、0 failures、0 errors、2 skipped。
- frontend `npm run lint` → 0 error；`npm run build` → 成功。
- **Mutation check 5 輪**（移除 guard、改壞 `terminal_resize` 字串、交換 cols/rows 引數、
  移除 unknown-type early return、改壞 `terminal_input` 字串），全數轉紅後還原，
  並以 md5 + `git diff --stat` 雙重確認還原精確。證實新測試非 tautological。
- 獨立推導 React effect 順序與 WebSocket 狀態機，確認初始 resize 必然入列、
  必然於 onopen 送出、不重複、順序不亂；StrictMode 雙掛載下 mount1 的 socket
  在 CONNECTING 時被 close，依 WHATWG 規格 `open` 永不觸發，故無 stale socket flush 路徑。
- 核對 pty4j `WinSize.java:68-73`、`NativePtyExecutor.java:123` 與 xterm
  `EventEmitter.ts:32-41` 原始碼。

### 驗收方逐項判定

HIGH ✅ / MEDIUM(cols-rows 驗證) ⚠️ 部分 / MEDIUM(handler 測試) ✅ /
LOW(文案) ✅ / LOW(格式變更) ❌ 明示保留 / LOW(untracked) ✅ /
INFO(onResize 副作用) ❌ 未處理 / INFO(空行換行) ✅

### 驗收發現的新問題與後續修正

使用者指示三項全部處理：

- [LOW→已修] `TerminalSession.java:50-57`
  原 guard 只驗下界。pty4j 將 int 窄化為 short，`cols: 65536` 可通過 `> 0` 檢查
  卻以 `ws_col=0` 打進 ioctl —— 正是 guard 要擋的 0x0 狀態。已加上
  `MAX_WINDOW_SIZE = 1000` 上界，並新增 `resizeIgnoresOversizedValues` 測試
  （驗證 65536 與 1001 皆被擋）。
- [INFO→已修] `TerminalWebSocketHandlerTest.java:41-45`
  原用 `new ObjectMapper()`，比 production 注入的 Spring mapper 嚴格
  （`FAIL_ON_UNKNOWN_PROPERTIES` 一開一關），前端日後擴充協定會讓測試假紅。
  已改用 `Jackson2ObjectMapperBuilder.json().build()`，並新增
  `unknownFieldDoesNotBreakDispatch` 測試案。
- [LOW→已修] 前端零自動化測試（驗收方認定的最大長期缺口）
  已導入 vitest + jsdom + @testing-library/react（3 個 devDependency），
  `vite.config.ts` 改用 `vitest/config` 的 `defineConfig` 並設 `environment: 'jsdom'`，
  `package.json` 新增 `test` script。新增
  `frontend/src/hooks/useWebSocket.test.ts` 4 個測試案，覆蓋 M2 核心修法：
  CONNECTING 期間暫存並依序補送、OPEN 後直送不重複、CLOSED 後丟棄不累積、
  收訊轉交 onMessage。

### 追加修正後的驗證

- backend `sh ./mvnw clean test` → 10 tests、0 failures、0 errors、2 skipped。
- frontend `npm test` → 4 passed；`npm run lint` → 0 error；
  `npm run build` → 成功（build 仍使用專案自身的 Vite 5.4.21）。
- **Mutation check 3 輪**（拿掉前端 CONNECTING 入列分支、拿掉 onopen flush、
  拿掉後端上界檢查）全數轉紅；還原後 md5 與備份逐檔一致，重跑全綠。

### 剩餘風險與未執行的驗證

- `useTerminal.ts:15-20` 的訂閱函式帶立即副作用（INFO）未處理，維持隱性契約。
- `TerminalWebSocketHandler.java` 與 M2 無關的格式變更維持保留。
- `handleTextMessage` 在 session 不存在時仍 throw `IllegalStateException` 而非降級處理。
- production bundle（非 StrictMode）路徑未做端對端測試。
- 未於 WS frame 層級確認初始 resize 只送一次（送兩次亦無害）。
- Windows 平台未驗證（2 個測試在 macOS skip）。
- Base64 → `atob` → `Uint8Array` 對非 ASCII 與被切斷多位元組序列的保真度未測。
- `useWebSocket` 的 `onerror`/`onclose` handler 與 `JSON.parse` try/catch 仍缺。
- 追加修正（上界、ObjectMapper、vitest）本身未經第二次獨立驗收。

---

## 第二輪獨立驗收與收尾修正（2026-08-17）

**狀態**：M2 完成。

前一段的三項追加修正同樣由實作方自驗，故再派一個獨立 context 驗收，範圍限縮在
那三項（M2 主體已於前一輪驗收通過）。

### 驗收方判定

- **後端 cols/rows 上界** ✅：以 pty4j 原始碼（`WinSize` ctor、Unix
  `NativePtyExecutor.java:123`、Windows `PseudoConsole.java:19`）證實雙重 short 窄化，
  確認 guard 無繞過路徑，mutation 連邊界值 1000→1001 都轉紅。
- **測試用 ObjectMapper** ✅：驗收方自寫探針啟動真實 Spring context，證實
  `handler` 注入的就是 context 的 ObjectMapper bean，與
  `Jackson2ObjectMapperBuilder.json().build()` 的差異僅 2 項序列化日期設定
  （此路徑只做反序列化），10 組真實 payload 行為完全一致。不是「換一種不一致」。
- **前端測試框架導入** ⚠️：基礎設施接得正確，但測試本身有實測出的 false pass。

### 驗收方實測出的測試缺陷（4 個 mutation 未轉紅）

- `MockWebSocket.close()` 直接設 CLOSED，但 WHATWG 規格是先進入 CLOSING。
  驗收方把 `send` 改成「非 OPEN 且非 CLOSED 就入列」——真實瀏覽器會在整段關閉
  握手期間無限累積 queue，正是該測試案宣稱要防的——**7 個測試當時仍全數通過**。
- WebSocket URL 路徑無任何斷言；改成 `/ws/WRONG` 測試全過。
  這正是 M1 出過的 CRITICAL 類型。
- `onMessageRef` 存在的理由未被測試；繞過 ref 間接層測試全過。
- unmount cleanup 未覆蓋。

### 本次收尾修正（使用者指示三項全做）

- `TerminalSession.java:15-21,52-62`
  上界改為 **clamp 而非整個丟棄**。原作法在 cols 越界時會連帶讓合法的 rows 失效；
  驗收方指出 4K 螢幕 Chrome 縮至 25% 時 cols 可超過 1500，屬可觸及路徑。
  註解補上 1000 的依據（不截斷的安全邊界其實是 `Short.MAX_VALUE`，此處取更保守值）。
  測試改為 `resizeClampsOversizedValues` 與 `resizeClampsOnlyTheOversizedDimension`。
- `frontend/src/hooks/useWebSocket.test.ts` 由 4 案擴為 7 案，修掉上述缺口：
  `MockWebSocket.close()` 改為 CLOSING 語意、新增 URL 斷言、新增
  「onMessage identity 改變不重建連線且以最新 callback 收訊」、新增 unmount 關閉連線。
  關閉握手測試改以「強制觸發 onopen 檢查有無殘留 queue 被補送」來鎖住行為。
- npm audit 紀錄更正（見下）。

### 驗證

- backend `sh ./mvnw clean test` → BUILD SUCCESS，11 tests、0 failures、0 errors、2 skipped。
- frontend `npm test` → 7 passed；`npm run lint` → 0 error；
  `npm run build` → 成功，仍使用專案自身的 Vite 5.4.21。
- **Mutation check 4 輪**，針對驗收方指出的缺口反向驗證：
  路徑改錯 → 轉紅；繞過 `onMessageRef` → 轉紅；drop 條件只認 CLOSED（原 false pass）
  → 轉紅；拿掉 cols clamp → 轉紅。還原後 md5 與備份逐檔一致。

### npm audit 紀錄更正

先前各段記錄的「既有 2 個依賴漏洞」已過期。實測為
**4 vulnerabilities（1 moderate、3 high）**，來源 brace-expansion、esbuild/vite、js-yaml，
三者在導入 vitest 前的 lockfile 中皆已存在——新增依賴未帶進任何新 advisory。
維持先前決議不執行 `npm audit fix --force`。

### 明確未覆蓋（不是 blocker，M3 開工前處理）

- **unmount 時清空 `pendingRef` 無法從外部觀察**：hook 實例連同 ref 一起被回收，
  拿掉那行清空程式碼測試不會轉紅。此處只測到「unmount 會關閉連線」。
- StrictMode 雙掛載未覆蓋（`main.tsx` 實際使用 `<StrictMode>`，但 `renderHook`
  預設不包）。前一輪驗收已用規格推導確認該路徑安全，但無自動化保護。
- vitest 4 的 peer 需求使 `node_modules/vitest/node_modules/` 另裝一份 vite 8：
  `vite.config.ts` 的 `defineConfig` 型別來自 vite 8，卻餵給 vite 5；
  vite-8-only 選項會通過 tsc 而被 vite 5 靜默忽略。測試的 transform pipeline
  （vite 8 + oxc）與 build（vite 5 + esbuild）不是同一條。
- `useTerminal.ts:15-20` 訂閱函式帶立即副作用（INFO）維持未處理。
- production bundle 路徑、Windows 平台、Base64 多位元組保真度維持未測。
- 本次收尾修正未再經第三輪獨立驗收。
