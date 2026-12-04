import { useEffect, useState, type FormEvent } from 'react'
import { Bot, Send, Sparkles, Volume2, VolumeX } from 'lucide-react'
import { BoldButton, BoldCard, BoldInput, BoldSelect } from '../../components'
import { aiService } from '../../services'
import { normalizeApiError } from '../../utils/apiError'

interface ChatMessage {
  id: string
  role: 'user' | 'assistant'
  text: string
  suggestions?: string[]
}

const LANGUAGES = [
  { label: 'English', value: 'en', speechLang: 'en-IN' },
  { label: 'Tamil', value: 'ta', speechLang: 'ta-IN' },
  { label: 'Hindi', value: 'hi', speechLang: 'hi-IN' },
]

export function AiChatPage() {
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [input, setInput] = useState('')
  const [language, setLanguage] = useState('en')
  const [ttsEnabled, setTtsEnabled] = useState(false)
  const [sending, setSending] = useState(false)
  const [dailySummary, setDailySummary] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    aiService
      .getDailySummary()
      .then((res) => {
        if (!cancelled && res.data?.summary) {
          setDailySummary(res.data.summary)
        }
      })
      .catch(() => {
        // Optional daily summary
      })
    return () => {
      cancelled = true
    }
  }, [])

  const speakText = (text: string) => {
    if (!ttsEnabled || typeof window === 'undefined' || !('speechSynthesis' in window)) return
    window.speechSynthesis.cancel()
    const utterance = new SpeechSynthesisUtterance(text)
    utterance.lang = LANGUAGES.find((l) => l.value === language)?.speechLang || 'en-IN'
    window.speechSynthesis.speak(utterance)
  }

  const sendMessage = async (textToSend: string) => {
    const trimmed = textToSend.trim()
    if (!trimmed || sending) return

    const userMsg: ChatMessage = { id: `u-${Date.now()}`, role: 'user', text: trimmed }
    const historyPayload = messages.slice(-6).map((m) => ({ role: m.role, text: m.text }))

    setMessages((prev) => [...prev, userMsg])
    setInput('')
    setSending(true)

    try {
      const res = await aiService.chat({
        message: trimmed,
        language_hint: language,
        history: historyPayload,
      })
      const d = res.data as { answer?: string; suggestions?: string[] } | undefined
      const answer = d?.answer || 'I could not generate a response right now.'
      const assistantMsg: ChatMessage = {
        id: `a-${Date.now()}`,
        role: 'assistant',
        text: answer,
        suggestions: d?.suggestions,
      }
      setMessages((prev) => [...prev, assistantMsg])
      speakText(answer)
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          id: `e-${Date.now()}`,
          role: 'assistant',
          text: normalizeApiError(err, 'Unable to reach Dukaan Mitra right now.').message,
        },
      ])
    } finally {
      setSending(false)
    }
  }

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault()
    sendMessage(input)
  }

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-4">
      <BoldCard className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl border-2 border-[var(--ss-border)] bg-[var(--ss-blue)] text-white">
            <Bot className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-lg font-bold">Dukaan Mitra AI</h2>
            <p className="text-xs text-[var(--ss-muted)]">
              Ask about low stock, today&apos;s sales, reorder priorities, or slow-moving items.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <div className="w-32">
            <BoldSelect value={language} onChange={(e) => setLanguage(e.target.value)}>
              {LANGUAGES.map((l) => (
                <option key={l.value} value={l.value}>
                  {l.label}
                </option>
              ))}
            </BoldSelect>
          </div>
          <button
            type="button"
            onClick={() => setTtsEnabled((v) => !v)}
            title={ttsEnabled ? 'Disable voice playback' : 'Enable voice playback'}
            className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-xl border-2 border-[var(--ss-border)] bg-[var(--ss-raised)]"
          >
            {ttsEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
          </button>
        </div>
      </BoldCard>

      {dailySummary && (
        <BoldCard tone="yellow" className="text-xs">
          <div className="flex items-center gap-1.5 font-bold text-[#0B1230]">
            <Sparkles className="h-3.5 w-3.5" />
            <span>Daily Business Summary</span>
          </div>
          <p className="mt-1 whitespace-pre-line text-[#0B1230]/85">{dailySummary}</p>
        </BoldCard>
      )}

      <BoldCard className="flex min-h-[360px] flex-col justify-between gap-4">
        <div className="max-h-[420px] space-y-3 overflow-y-auto pr-1">
          {messages.length === 0 ? (
            <div className="space-y-3 py-10 text-center">
              <p className="text-sm font-medium text-[var(--ss-muted)]">
                Try asking a question about your store:
              </p>
              <div className="flex flex-wrap justify-center gap-2">
                {[
                  'What needs reordering today?',
                  'Show my top selling products',
                  'Which items are slow moving?',
                ].map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    onClick={() => sendMessage(prompt)}
                    className="cursor-pointer rounded-xl border-2 border-[var(--ss-border)] bg-[var(--ss-pale-blue)]/50 px-3 py-1.5 text-xs font-bold hover:bg-[#FFC93C] hover:text-[#0B1230]"
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((m) => (
              <div
                key={m.id}
                className={`flex flex-col ${m.role === 'user' ? 'items-end' : 'items-start'}`}
              >
                <div
                  className={`max-w-[85%] rounded-2xl border-2 border-[var(--ss-border)] px-4 py-2.5 text-sm whitespace-pre-line ${
                    m.role === 'user'
                      ? 'bg-[#FFC93C] font-medium text-[#0B1230]'
                      : 'bg-[var(--ss-raised)] text-[var(--ss-ink)]'
                  }`}
                >
                  {m.text}
                </div>
                {m.suggestions && m.suggestions.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {m.suggestions.map((s) => (
                      <button
                        key={s}
                        type="button"
                        onClick={() => sendMessage(s)}
                        className="cursor-pointer rounded-lg border border-[var(--ss-border)] bg-[var(--ss-card)] px-2.5 py-1 text-[11px] font-bold hover:bg-[#DCE6FF] hover:text-[#0B1230]"
                      >
                        {s}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ))
          )}
        </div>

        <form onSubmit={handleSubmit} className="flex items-end gap-2">
          <div className="flex-1">
            <BoldInput
              placeholder="Ask Dukaan Mitra..."
              value={input}
              maxLength={500}
              onChange={(e) => setInput(e.target.value)}
            />
          </div>
          <BoldButton type="submit" loading={sending} leftIcon={<Send className="h-4 w-4" />}>
            Send
          </BoldButton>
        </form>
      </BoldCard>
    </div>
  )
}
