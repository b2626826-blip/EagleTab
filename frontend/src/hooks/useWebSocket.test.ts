import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { ServerMessage } from '../types/protocol'
import { useWebSocket } from './useWebSocket'

/**
 * 可手動控制連線狀態的假 WebSocket，用來觀察 send 在各狀態下的行為。
 * readyState 轉換依 WHATWG 規格：close() 進入 CLOSING，握手完成才是 CLOSED。
 */
class MockWebSocket {
    static readonly CONNECTING = 0
    static readonly OPEN = 1
    static readonly CLOSING = 2
    static readonly CLOSED = 3

    /** 最近一次建立的實例，供測試取得 hook 內部的 socket。 */
    static last: MockWebSocket | null = null
    /** 建立次數，用來偵測非預期的重連。 */
    static created = 0

    readyState: number = MockWebSocket.CONNECTING
    sent: string[] = []
    onopen: (() => void) | null = null
    onmessage: ((event: { data: string }) => void) | null = null

    constructor(readonly url: string) {
        MockWebSocket.last = this
        MockWebSocket.created += 1
    }

    send(data: string) {
        this.sent.push(data)
    }

    close() {
        this.readyState = MockWebSocket.CLOSING
    }

    /** 模擬伺服器接受連線。 */
    accept() {
        this.readyState = MockWebSocket.OPEN
        this.onopen?.()
    }
}

function setup() {
    const onMessage = vi.fn()
    const { result, unmount } = renderHook(() => useWebSocket({ onMessage }))
    return { result, unmount, onMessage, socket: MockWebSocket.last! }
}

describe('useWebSocket', () => {
    beforeEach(() => {
        MockWebSocket.last = null
        MockWebSocket.created = 0
        vi.stubGlobal('WebSocket', MockWebSocket)
    })

    afterEach(() => {
        vi.unstubAllGlobals()
    })

    it('連線至 /ws/terminal', () => {
        const { socket } = setup()

        expect(socket.url).toBe(`ws://${window.location.host}/ws/terminal`)
    })

    it('連線建立前送出的訊息會暫存，並在 onopen 後依原順序補送', () => {
        const { result, socket } = setup()

        act(() => {
            result.current.send({ type: 'terminal_resize', cols: 120, rows: 40 })
            result.current.send({ type: 'terminal_input', data: 'ls\n' })
        })

        expect(socket.sent).toEqual([])

        act(() => {
            socket.accept()
        })

        expect(socket.sent).toEqual([
            JSON.stringify({ type: 'terminal_resize', cols: 120, rows: 40 }),
            JSON.stringify({ type: 'terminal_input', data: 'ls\n' }),
        ])
    })

    it('連線建立後直接送出，不會重複補送', () => {
        const { result, socket } = setup()

        act(() => {
            socket.accept()
        })
        act(() => {
            result.current.send({ type: 'terminal_input', data: 'ls\n' })
        })

        expect(socket.sent).toEqual([
            JSON.stringify({ type: 'terminal_input', data: 'ls\n' }),
        ])
    })

    it('關閉握手期間送出的訊息直接丟棄，不會排進 queue', () => {
        const { result, socket } = setup()

        act(() => {
            socket.accept()
        })
        act(() => {
            socket.close()
        })
        expect(socket.readyState).toBe(MockWebSocket.CLOSING)

        act(() => {
            result.current.send({ type: 'terminal_input', data: 'ls\n' })
        })
        expect(socket.sent).toEqual([])

        // 真實連線關閉後不會再 open；此處強制觸發只為檢查有無殘留 queue 被補送。
        act(() => {
            socket.accept()
        })
        expect(socket.sent).toEqual([])
    })

    it('onMessage identity 改變不會重建連線，且以最新的 callback 收訊', () => {
        const first = vi.fn()
        const second = vi.fn()
        const { rerender } = renderHook(
            ({ onMessage }: { onMessage: (message: ServerMessage) => void }) =>
                useWebSocket({ onMessage }),
            { initialProps: { onMessage: first } },
        )
        const socket = MockWebSocket.last!

        rerender({ onMessage: second })

        expect(MockWebSocket.created).toBe(1)
        expect(MockWebSocket.last).toBe(socket)

        act(() => {
            socket.onmessage?.({
                data: JSON.stringify({ type: 'terminal_output', data: 'YWJj' }),
            })
        })

        expect(second).toHaveBeenCalledOnce()
        expect(first).not.toHaveBeenCalled()
    })

    it('unmount 會關閉連線', () => {
        const { unmount, socket } = setup()

        unmount()

        expect(socket.readyState).toBe(MockWebSocket.CLOSING)
    })

    it('收到的伺服器訊息會解析後轉給 onMessage', () => {
        const { socket, onMessage } = setup()

        act(() => {
            socket.onmessage?.({
                data: JSON.stringify({ type: 'terminal_output', data: 'YWJj' }),
            })
        })

        expect(onMessage).toHaveBeenCalledWith({ type: 'terminal_output', data: 'YWJj' })
    })
})
