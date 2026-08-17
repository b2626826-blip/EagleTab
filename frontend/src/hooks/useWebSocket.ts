import { useCallback, useEffect, useRef } from 'react'
import type { ClientMessage, ServerMessage } from '../types/protocol'

type UseWebSocketOptions = {
    onMessage: (message: ServerMessage) => void
}

export function useWebSocket({ onMessage }: UseWebSocketOptions) {
    const sockRef = useRef<WebSocket | null>(null)

    const onMessageRef = useRef(onMessage)

    // 連線尚在 CONNECTING 時送出的訊息先暫存，onopen 後依序補送。
    // 初始尺寸同步發生在 mount effect 期間，此時 socket 必為 CONNECTING。
    const pendingRef = useRef<ClientMessage[]>([])

    useEffect(() => {
        onMessageRef.current = onMessage
    }, [onMessage])

    useEffect(() => {
        const protocol = window.location.protocol === 'https:' ? 'wss' : 'ws'
        const url = `${protocol}://${window.location.host}/ws/terminal`
        const socket = new WebSocket(url)

        sockRef.current = socket

        socket.onopen = () => {
            const pending = pendingRef.current
            pendingRef.current = []
            pending.forEach((message) => {
                socket.send(JSON.stringify(message))
            })
        }

        socket.onmessage = (event) => {
            const message = JSON.parse(event.data) as ServerMessage
            onMessageRef.current(message)
        }

        return () => {
            socket.close()
            sockRef.current = null
            pendingRef.current = []
        }
    }, [])

    const send = useCallback((message: ClientMessage) => {
        const socket = sockRef.current

        if (socket?.readyState === WebSocket.CONNECTING) {
            pendingRef.current.push(message)
            return false
        }

        if (socket?.readyState !== WebSocket.OPEN) {
            return false
        }

        socket.send(JSON.stringify(message))
        return true
    }, [])

    return { send }
}
