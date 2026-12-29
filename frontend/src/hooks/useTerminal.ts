import { useCallback, useEffect, useRef } from "react";
import { Terminal } from "@xterm/xterm";
import { FitAddon } from "@xterm/addon-fit";
import '@xterm/xterm/css/xterm.css'

export function useTerminal(){
    const containerRef = useRef<HTMLDivElement>(null)
    const terminalRef = useRef<Terminal | null>(null)
    const write = useCallback((data : Uint8Array) => {
        terminalRef.current?.write(data)
    }, [])
    const onData = useCallback ((listener: (data : string) => void) => {
        return terminalRef.current?.onData(listener)
    }, [])
    const onResize = useCallback((listener: (size: {cols: number; rows: number}) => void) => {
        const terminal = terminalRef.current
        if (!terminal) return
        listener({ cols: terminal.cols, rows: terminal.rows})
        return terminal.onResize(listener)
    }, [])

    useEffect(() => {
        const container = containerRef.current
        if (!container) return

        const terminal = new Terminal({ cursorBlink : true })
        const fitAddon = new FitAddon()
        const resizeObserver = new ResizeObserver(() => {
            fitAddon.fit()
        })
        resizeObserver.observe(container)

        terminal.loadAddon(fitAddon)
        terminal.open(container)
        fitAddon.fit()
        terminalRef.current = terminal

        return () => {
            resizeObserver.disconnect()
            terminalRef.current = null
            terminal.dispose()
        }
    }, [])

    return { containerRef, write, onData, onResize }
}
