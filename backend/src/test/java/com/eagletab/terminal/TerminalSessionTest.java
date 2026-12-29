package com.eagletab.terminal;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;

import org.junit.jupiter.api.Test;
import org.springframework.web.socket.WebSocketSession;

import com.pty4j.PtyProcess;
import com.pty4j.WinSize;

class TerminalSessionTest{
    
    @Test
    void resizeUpdatePtyWindowSize() {
        WebSocketSession webSocketSession = mock(WebSocketSession.class);
        PtyProcess ptyProcess = mock(PtyProcess.class);
        TerminalSession terminalSession = new TerminalSession(webSocketSession, ptyProcess);

        terminalSession.resize(120, 40);

        verify(ptyProcess).setWinSize(new WinSize(120, 40));
    }

    @Test
    void resizeIgnoresNonPositiveSize() {
        WebSocketSession webSocketSession = mock(WebSocketSession.class);
        PtyProcess ptyProcess = mock(PtyProcess.class);
        TerminalSession terminalSession = new TerminalSession(webSocketSession, ptyProcess);

        terminalSession.resize(0, 0);
        terminalSession.resize(120, -1);

        verify(ptyProcess, never()).setWinSize(any(WinSize.class));
    }

    @Test
    void resizeClampsOversizedValues() {
        WebSocketSession webSocketSession = mock(WebSocketSession.class);
        PtyProcess ptyProcess = mock(PtyProcess.class);
        TerminalSession terminalSession = new TerminalSession(webSocketSession, ptyProcess);

        // 65536 為正值，但 pty4j 窄化為 short 後會變成 0，必須在此收斂。
        terminalSession.resize(65536, 65536);

        verify(ptyProcess).setWinSize(new WinSize(1000, 1000));
    }

    @Test
    void resizeClampsOnlyTheOversizedDimension() {
        WebSocketSession webSocketSession = mock(WebSocketSession.class);
        PtyProcess ptyProcess = mock(PtyProcess.class);
        TerminalSession terminalSession = new TerminalSession(webSocketSession, ptyProcess);

        terminalSession.resize(1001, 40);

        // cols 越界不應讓合法的 rows 一併失效。
        verify(ptyProcess).setWinSize(new WinSize(1000, 40));
    }
}
