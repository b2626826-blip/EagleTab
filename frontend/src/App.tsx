import { useCallback, useEffect } from 'react'
import { useWebSocket } from './hooks/useWebSocket'
import type { ServerMessage } from './types/protocol'
import { TerminalView } from './components/TerminalView'
import { useTerminal } from './hooks/useTerminal'
import './App.css'

function decodeBase64(data: string) {
  const binary = atob(data)
  const bytes = new Uint8Array(binary.length)

  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index)
  }
  return bytes
}

function App() {
  const { containerRef, write, onData, onResize } = useTerminal()
  const handleMessage = useCallback((message: ServerMessage) => {
    write(decodeBase64(message.data))
  }, [write])

  const { send } = useWebSocket({ onMessage: handleMessage })

  useEffect(() => {
    const subscription = onData((data) => {
      send({ type: 'terminal_input', data })
    })
    return () => {
      subscription?.dispose()
    }
  }, [onData, send])

  useEffect(() => {
    const subscription = onResize(({ cols, rows }) => {
      send({ type: 'terminal_resize', cols, rows })
    })

    return () => {
      subscription?.dispose()
    }
  }, [onResize, send])

  return (
    <main>
      <p>EagleTab M2 terminal</p>
      <TerminalView containerRef={containerRef} />
    </main>
  )
}

export default App