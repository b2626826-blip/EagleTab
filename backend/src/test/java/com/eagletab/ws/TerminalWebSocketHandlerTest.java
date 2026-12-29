package com.eagletab.ws;

import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.converter.json.Jackson2ObjectMapperBuilder;
import org.springframework.web.socket.TextMessage;
import org.springframework.web.socket.WebSocketSession;

import com.eagletab.terminal.TerminalEngine;
import com.eagletab.terminal.TerminalSession;
import com.eagletab.terminal.TerminalSessionRegistry;

/** 驗證 handler 依訊息 type 分派到正確的 TerminalSession 操作。 */
class TerminalWebSocketHandlerTest {

    private TerminalSession terminalSession;
    private WebSocketSession webSocketSession;
    private TerminalWebSocketHandler handler;

    @BeforeEach
    void setUp() {
        terminalSession = mock(TerminalSession.class);
        webSocketSession = mock(WebSocketSession.class);
        when(webSocketSession.getId()).thenReturn("session-1");

        TerminalSessionRegistry registry = mock(TerminalSessionRegistry.class);
        when(registry.get("session-1")).thenReturn(terminalSession);

        handler = new TerminalWebSocketHandler(
                mock(TerminalEngine.class),
                registry,
                // 與 Spring Boot 注入的 mapper 一致（FAIL_ON_UNKNOWN_PROPERTIES 為關閉），
                // 避免測試比 production 嚴格而在協定擴充時假紅。
                Jackson2ObjectMapperBuilder.json().build());
    }

    @Test
    void terminalInputWritesToPty() throws Exception {
        handler.handleTextMessage(
                webSocketSession,
                new TextMessage("{\"type\":\"terminal_input\",\"data\":\"ls\\n\"}"));

        verify(terminalSession).write("ls\n");
        verify(terminalSession, never()).resize(anyInt(), anyInt());
    }

    @Test
    void terminalResizeUpdatesWindowSize() throws Exception {
        handler.handleTextMessage(
                webSocketSession,
                new TextMessage("{\"type\":\"terminal_resize\",\"cols\":120,\"rows\":40}"));

        verify(terminalSession).resize(120, 40);
        verify(terminalSession, never()).write(anyString());
    }

    @Test
    void unknownFieldDoesNotBreakDispatch() throws Exception {
        handler.handleTextMessage(
                webSocketSession,
                new TextMessage("{\"type\":\"terminal_input\",\"data\":\"ls\\n\",\"future\":1}"));

        verify(terminalSession).write("ls\n");
    }

    @Test
    void unknownTypeIsIgnored() throws Exception {
        handler.handleTextMessage(
                webSocketSession,
                new TextMessage("{\"type\":\"terminal_bogus\",\"data\":\"ls\\n\"}"));

        verifyNoInteractions(terminalSession);
    }
}
