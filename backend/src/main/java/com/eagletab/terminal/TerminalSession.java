package com.eagletab.terminal;

import java.io.IOException;
import java.nio.charset.StandardCharsets;

import org.springframework.web.socket.WebSocketSession;
import org.springframework.web.socket.handler.ConcurrentWebSocketSessionDecorator;

import com.pty4j.PtyProcess;
import com.pty4j.WinSize;

/** 封裝單一 WebSocket 連線及其 PTY，提供輸入、輸出與關閉所需操作。 */
public class TerminalSession {

    /**
     * PTY 視窗尺寸上限。pty4j 的 {@code WinSize} 會把 int 窄化為 short 再寫入 C struct
     * winsize，因此 65536 這類值會截斷成 0。不截斷的安全邊界其實是 {@code Short.MAX_VALUE}，
     * 此處取遠低於它的 1000：實務終端機欄列數不會超過此值，提早收斂可讓 native 層
     * 只收到合理輸入。
     */
    private static final int MAX_WINDOW_SIZE = 1000;

    /** 使用可安全序列化傳送的 decorator 包裝原始 WebSocket 連線。 */
    private final WebSocketSession webSocketSession;
    /** 此連線專用的作業系統虛擬終端機程序。 */
    private final PtyProcess ptyProcess;

    /** 建立 WebSocket 與 PTY 的一對一工作階段。 */
    public TerminalSession(WebSocketSession webSocketSession, PtyProcess ptyProcess) {
        // 限制單次傳送等待時間與緩衝區，避免慢速用戶端無限占用記憶體。
        this.webSocketSession = new ConcurrentWebSocketSessionDecorator(webSocketSession, 5_000, 512 * 1024);
        this.ptyProcess = ptyProcess;
    }

    /** 回傳 WebSocket ID，作為整個終端機工作階段的識別碼。 */
     public String getId() {
        return webSocketSession.getId();
    }

    /** 回傳用於傳送終端機輸出的 WebSocket 連線。 */
    public WebSocketSession getWebSocketSession() {
        return webSocketSession;
    }

    /** 回傳底層 PTY，供輸出路由器讀取 Shell 輸出。 */
    public PtyProcess getPtyProcess() {
        return ptyProcess;
    }

    /** 將前端輸入以 UTF-8 寫入 Shell，並立即送出緩衝內容。 */
    public void write(String data) throws IOException {
        ptyProcess.getOutputStream().write(data.getBytes(StandardCharsets.UTF_8));
        ptyProcess.getOutputStream().flush();
    }

    /**
     * 將 PTY 視窗大小更新為前端 xterm 的欄列數。非正值為無效輸入直接忽略；
     * 過大值收斂至上限，避免單一維度越界時連帶讓另一維度的合法值失效。
     */
    public void resize(int cols, int rows) {
        if (cols <= 0 || rows <= 0) {
            return;
        }
        ptyProcess.setWinSize(new WinSize(
                Math.min(cols, MAX_WINDOW_SIZE),
                Math.min(rows, MAX_WINDOW_SIZE)));
    }

    /** 強制終止工作階段所持有的 PTY 程序。 */
    public void destroy() {
        ptyProcess.destroyForcibly();
    }
}
