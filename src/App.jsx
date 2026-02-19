import { useEffect, useRef, useState } from 'react'
import './App.css'

const randomDelay = () => Math.floor(1500 + Math.random() * 2500)

function App() {
  const [status, setStatus] = useState('idle') // idle | waiting | go | result | false
  const [message, setMessage] = useState('Ready?')
  const [reactionMs, setReactionMs] = useState(null)
  const [history, setHistory] = useState([])
  const [bestMs, setBestMs] = useState(null)
  const [avgMs, setAvgMs] = useState(null)
  const [bgmOn, setBgmOn] = useState(true)
  const timeoutRef = useRef(null)
  const startRef = useRef(0)
  const audioCtxRef = useRef(null)
  const bgmRef = useRef({ osc: null, gain: null })

  useEffect(() => {
    return () => {
      if (timeoutRef.current) clearTimeout(timeoutRef.current)
      if (audioCtxRef.current) audioCtxRef.current.close()
    }
  }, [])

  const resetRound = () => {
    if (timeoutRef.current) clearTimeout(timeoutRef.current)
    setStatus('idle')
    setMessage('Ready?')
    setReactionMs(null)
  }

  const ensureAudio = () => {
    if (!audioCtxRef.current) {
      audioCtxRef.current = new (window.AudioContext || window.webkitAudioContext)()
    }
    if (audioCtxRef.current.state === 'suspended') {
      audioCtxRef.current.resume()
    }
  }

  const startBgm = () => {
    if (!bgmOn) return
    ensureAudio()
    if (bgmRef.current.osc) return

    const ctx = audioCtxRef.current
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = 'triangle'
    osc.frequency.value = 110
    gain.gain.value = 0.015
    osc.connect(gain)
    gain.connect(ctx.destination)
    osc.start()

    bgmRef.current = { osc, gain }
  }

  const stopBgm = () => {
    if (bgmRef.current.osc) {
      bgmRef.current.osc.stop()
      bgmRef.current.osc.disconnect()
      bgmRef.current.gain.disconnect()
      bgmRef.current = { osc: null, gain: null }
    }
  }

  const playBeep = (type = 'start') => {
    ensureAudio()
    const ctx = audioCtxRef.current
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = 'square'
    const freqMap = { start: 440, wait: 220, go: 880, false: 140, result: 660 }
    osc.frequency.value = freqMap[type] || 440
    gain.gain.setValueAtTime(0.0001, ctx.currentTime)
    gain.gain.exponentialRampToValueAtTime(0.2, ctx.currentTime + 0.01)
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.18)
    osc.connect(gain)
    gain.connect(ctx.destination)
    osc.start()
    osc.stop(ctx.currentTime + 0.2)
  }

  const startRound = () => {
    if (timeoutRef.current) clearTimeout(timeoutRef.current)
    setStatus('waiting')
    setMessage('WAIT...')
    setReactionMs(null)

    timeoutRef.current = setTimeout(() => {
      startRef.current = performance.now()
      setStatus('go')
      setMessage('GO!')
      playBeep('go')
    }, randomDelay())
  }

  const handleClick = () => {
    startBgm()

    if (status === 'idle' || status === 'result' || status === 'false') {
      playBeep('start')
      startRound()
      return
    }

    if (status === 'waiting') {
      if (timeoutRef.current) clearTimeout(timeoutRef.current)
      setStatus('false')
      setMessage('FALSE START')
      playBeep('false')
      return
    }

    if (status === 'go') {
      const end = performance.now()
      const ms = Math.round(end - startRef.current)
      setReactionMs(ms)
      setStatus('result')
      setMessage('NICE!')
      playBeep('result')

      const nextHistory = [ms, ...history].slice(0, 5)
      setHistory(nextHistory)
      const nextBest = bestMs == null ? ms : Math.min(bestMs, ms)
      setBestMs(nextBest)
      const avg = Math.round(nextHistory.reduce((a, b) => a + b, 0) / nextHistory.length)
      setAvgMs(avg)
    }
  }

  useEffect(() => {
    const onKey = (e) => {
      if (e.code === 'Space') {
        e.preventDefault()
        handleClick()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  useEffect(() => {
    if (!bgmOn) {
      stopBgm()
    }
  }, [bgmOn])

  return (
    <div className="app crt">
      <header className="header">
        <h1>Reaction Speed</h1>
        <p>Click when it says GO. Early click = False Start.</p>
      </header>

      <div
        className={`panel ${status}`}
        onClick={handleClick}
        role="button"
        aria-label="reaction panel"
      >
        <div className="panel-content">
          <div className="status">{message}</div>
          <div className="hint">
            {status === 'idle' && 'Click to start'}
            {status === 'waiting' && 'Do not click yet'}
            {status === 'go' && 'Click now!'}
            {status === 'result' && 'Click to play again'}
            {status === 'false' && 'Click to retry'}
          </div>
        </div>
      </div>

      <section className="stats">
        <div className="stat">
          <div className="label">Last</div>
          <div className="value">{reactionMs ? `${reactionMs} ms` : '-'}</div>
        </div>
        <div className="stat">
          <div className="label">Best</div>
          <div className="value">{bestMs ? `${bestMs} ms` : '-'}</div>
        </div>
        <div className="stat">
          <div className="label">Avg (last 5)</div>
          <div className="value">{avgMs ? `${avgMs} ms` : '-'}</div>
        </div>
      </section>

      <section className="history">
        <div className="history-title">Recent</div>
        <div className="chips">
          {history.length === 0 ? (
            <span className="chip muted">No runs yet</span>
          ) : (
            history.map((ms, i) => (
              <span key={`${ms}-${i}`} className="chip">{ms} ms</span>
            ))
          )}
        </div>
      </section>

      <div className="controls">
        <button className="ghost" onClick={resetRound}>Reset</button>
        <button
          className="ghost"
          onClick={() => setBgmOn((v) => !v)}
        >
          BGM {bgmOn ? 'ON' : 'OFF'}
        </button>
      </div>
    </div>
  )
}

export default App
