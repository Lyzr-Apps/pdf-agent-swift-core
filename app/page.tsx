'use client'

import { useState, useRef, useEffect } from 'react'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Textarea } from '@/components/ui/textarea'
import { Badge } from '@/components/ui/badge'
import { Separator } from '@/components/ui/separator'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'
import { Search, ChevronDown, ChevronUp, Loader2, FileText } from 'lucide-react'
import { callAIAgent } from '@/lib/aiAgent'
import type { NormalizedAgentResponse } from '@/lib/aiAgent'

// Agent ID from workflow
const AGENT_ID = '697a2d8624d446a6625b0d5f'

// TypeScript interfaces from actual test response
interface Source {
  id: number
  document: string
  excerpt: string
}

interface KnowledgeSearchResult {
  answer: string
  sources: Source[]
  suggestions: string[]
  hasMatch: boolean
}

interface Message {
  id: string
  role: 'user' | 'agent'
  content: string
  timestamp: Date
  result?: KnowledgeSearchResult
}

// Header component
function Header() {
  return (
    <header className="bg-[#1a1a2e] border-b border-gray-800 py-4 px-6">
      <div className="max-w-4xl mx-auto">
        <h1 className="text-2xl font-bold text-white">Knowledge Search</h1>
        <p className="text-gray-400 text-sm mt-1">Search your document knowledge base</p>
      </div>
    </header>
  )
}

// Citation renderer - parses [1], [2] markers and makes them clickable
function AnswerWithCitations({
  text,
  onCitationClick
}: {
  text: string
  onCitationClick: (id: number) => void
}) {
  const parts = text.split(/(\[\d+\])/)

  return (
    <div className="text-gray-800 leading-relaxed">
      {parts.map((part, index) => {
        const match = part.match(/\[(\d+)\]/)
        if (match) {
          const citationId = parseInt(match[1])
          return (
            <button
              key={index}
              onClick={() => onCitationClick(citationId)}
              className="inline-flex items-center justify-center w-6 h-6 text-xs font-medium text-white bg-[#4361ee] rounded hover:bg-[#3651de] transition-colors mx-0.5"
              title={`Jump to source ${citationId}`}
            >
              {citationId}
            </button>
          )
        }
        return <span key={index}>{part}</span>
      })}
    </div>
  )
}

// Source card component
function SourceCard({ source, highlighted }: { source: Source; highlighted: boolean }) {
  return (
    <div
      className={`p-4 rounded-lg border transition-colors ${
        highlighted
          ? 'border-[#4361ee] bg-blue-50'
          : 'border-gray-200 bg-gray-50'
      }`}
    >
      <div className="flex items-start gap-3">
        <div className="flex-shrink-0 w-8 h-8 bg-[#4361ee] rounded-full flex items-center justify-center text-white font-bold text-sm">
          {source.id}
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-2">
            <FileText className="w-4 h-4 text-gray-500 flex-shrink-0" />
            <p className="text-sm font-medium text-gray-900 truncate">{source.document}</p>
          </div>
          <p className="text-sm text-gray-600 leading-relaxed">{source.excerpt}</p>
        </div>
      </div>
    </div>
  )
}

// Agent response message component
function AgentMessage({ message }: { message: Message }) {
  const [sourcesExpanded, setSourcesExpanded] = useState(false)
  const [highlightedSource, setHighlightedSource] = useState<number | null>(null)
  const sourceRefs = useRef<{ [key: number]: HTMLDivElement | null }>({})

  const result = message.result
  if (!result) return null

  const handleCitationClick = (id: number) => {
    setHighlightedSource(id)
    setSourcesExpanded(true)

    // Scroll to source after a brief delay to allow expansion
    setTimeout(() => {
      sourceRefs.current[id]?.scrollIntoView({ behavior: 'smooth', block: 'center' })
    }, 100)

    // Remove highlight after 2 seconds
    setTimeout(() => setHighlightedSource(null), 2000)
  }

  const handleSuggestionClick = (suggestion: string) => {
    const event = new CustomEvent('suggestion-click', { detail: suggestion })
    window.dispatchEvent(event)
  }

  // No match found - show suggestions prominently
  if (!result.hasMatch) {
    return (
      <div className="flex justify-start mb-4">
        <Card className="max-w-2xl bg-white shadow-sm border-gray-200">
          <CardContent className="p-5">
            <div className="mb-4">
              <Badge variant="outline" className="bg-yellow-50 text-yellow-800 border-yellow-300">
                No exact match found
              </Badge>
            </div>

            {result.suggestions.length > 0 && (
              <div>
                <p className="text-sm font-medium text-gray-700 mb-3">Did you mean:</p>
                <div className="flex flex-wrap gap-2">
                  {result.suggestions.map((suggestion, idx) => (
                    <button
                      key={idx}
                      onClick={() => handleSuggestionClick(suggestion)}
                      className="px-4 py-2 text-sm font-medium text-[#4361ee] bg-white border-2 border-[#4361ee] rounded-lg hover:bg-[#4361ee] hover:text-white transition-colors"
                    >
                      {suggestion}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    )
  }

  // Has match - show answer with citations and sources
  return (
    <div className="flex justify-start mb-4">
      <Card className="max-w-2xl bg-white shadow-sm border-gray-200">
        <CardContent className="p-5">
          {/* Answer with inline citations */}
          <div className="mb-4">
            <AnswerWithCitations
              text={result.answer}
              onCitationClick={handleCitationClick}
            />
          </div>

          {/* Sources section */}
          {result.sources.length > 0 && (
            <>
              <Separator className="my-4" />
              <Collapsible open={sourcesExpanded} onOpenChange={setSourcesExpanded}>
                <CollapsibleTrigger className="flex items-center gap-2 text-sm font-medium text-gray-700 hover:text-gray-900 transition-colors w-full">
                  {sourcesExpanded ? (
                    <ChevronUp className="w-4 h-4" />
                  ) : (
                    <ChevronDown className="w-4 h-4" />
                  )}
                  <span>View {result.sources.length} source{result.sources.length > 1 ? 's' : ''}</span>
                </CollapsibleTrigger>
                <CollapsibleContent className="mt-3 space-y-3">
                  {result.sources.map((source) => (
                    <div
                      key={source.id}
                      ref={(el) => { sourceRefs.current[source.id] = el }}
                    >
                      <SourceCard
                        source={source}
                        highlighted={highlightedSource === source.id}
                      />
                    </div>
                  ))}
                </CollapsibleContent>
              </Collapsible>
            </>
          )}

          {/* Additional suggestions if available */}
          {result.suggestions.length > 0 && (
            <>
              <Separator className="my-4" />
              <div>
                <p className="text-sm font-medium text-gray-700 mb-2">Related topics:</p>
                <div className="flex flex-wrap gap-2">
                  {result.suggestions.map((suggestion, idx) => (
                    <button
                      key={idx}
                      onClick={() => handleSuggestionClick(suggestion)}
                      className="px-3 py-1 text-xs font-medium text-gray-700 bg-gray-100 rounded-full hover:bg-gray-200 transition-colors"
                    >
                      {suggestion}
                    </button>
                  ))}
                </div>
              </div>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  )
}

// User message component
function UserMessage({ message }: { message: Message }) {
  return (
    <div className="flex justify-end mb-4">
      <div className="max-w-2xl bg-[#4361ee] text-white rounded-lg px-5 py-3 shadow-sm">
        <p className="text-sm leading-relaxed">{message.content}</p>
      </div>
    </div>
  )
}

// Loading indicator component
function TypingIndicator() {
  return (
    <div className="flex justify-start mb-4">
      <Card className="max-w-2xl bg-white shadow-sm border-gray-200">
        <CardContent className="p-5">
          <div className="flex items-center gap-3 text-gray-600">
            <Loader2 className="w-5 h-5 animate-spin" />
            <span className="text-sm">Searching knowledge base...</span>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}

// Main page component
export default function Home() {
  const [messages, setMessages] = useState<Message[]>([])
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const scrollAreaRef = useRef<HTMLDivElement>(null)
  const textareaRef = useRef<HTMLTextAreaElement>(null)

  // Auto-scroll to bottom when new messages arrive
  useEffect(() => {
    if (scrollAreaRef.current) {
      const scrollContainer = scrollAreaRef.current.querySelector('[data-radix-scroll-area-viewport]')
      if (scrollContainer) {
        scrollContainer.scrollTop = scrollContainer.scrollHeight
      }
    }
  }, [messages, loading])

  // Listen for suggestion clicks
  useEffect(() => {
    const handleSuggestionClick = (e: Event) => {
      const suggestion = (e as CustomEvent).detail
      setInput(suggestion)
      textareaRef.current?.focus()
      // Auto-submit after setting the suggestion
      setTimeout(() => handleSubmit(new Event('submit') as any, suggestion), 100)
    }

    window.addEventListener('suggestion-click', handleSuggestionClick)
    return () => window.removeEventListener('suggestion-click', handleSuggestionClick)
  }, [])

  const handleSubmit = async (e: React.FormEvent, suggestionText?: string) => {
    e.preventDefault()

    const queryText = suggestionText || input.trim()
    if (!queryText || loading) return

    // Clear input
    setInput('')

    // Add user message
    const userMessage: Message = {
      id: Date.now().toString(),
      role: 'user',
      content: queryText,
      timestamp: new Date()
    }
    setMessages(prev => [...prev, userMessage])

    // Call agent
    setLoading(true)
    try {
      const result = await callAIAgent(queryText, AGENT_ID)

      if (result.success && result.response.status === 'success') {
        // Extract the knowledge search result from response.result
        const knowledgeResult = result.response.result as KnowledgeSearchResult

        const agentMessage: Message = {
          id: (Date.now() + 1).toString(),
          role: 'agent',
          content: knowledgeResult.answer || 'No answer provided',
          timestamp: new Date(),
          result: knowledgeResult
        }
        setMessages(prev => [...prev, agentMessage])
      } else {
        // Error response
        const errorMessage: Message = {
          id: (Date.now() + 1).toString(),
          role: 'agent',
          content: result.response.message || 'An error occurred',
          timestamp: new Date(),
          result: {
            answer: result.response.message || 'An error occurred',
            sources: [],
            suggestions: [],
            hasMatch: false
          }
        }
        setMessages(prev => [...prev, errorMessage])
      }
    } catch (error) {
      const errorMessage: Message = {
        id: (Date.now() + 1).toString(),
        role: 'agent',
        content: 'Network error occurred',
        timestamp: new Date(),
        result: {
          answer: 'Network error occurred',
          sources: [],
          suggestions: [],
          hasMatch: false
        }
      }
      setMessages(prev => [...prev, errorMessage])
    } finally {
      setLoading(false)
    }
  }

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      handleSubmit(e as any)
    }
  }

  return (
    <div className="flex flex-col h-screen bg-white">
      <Header />

      {/* Chat messages area */}
      <div className="flex-1 overflow-hidden">
        <ScrollArea className="h-full" ref={scrollAreaRef}>
          <div className="max-w-4xl mx-auto px-6 py-6">
            {messages.length === 0 && (
              <div className="flex flex-col items-center justify-center h-full min-h-[400px] text-center">
                <div className="w-16 h-16 bg-[#4361ee] rounded-full flex items-center justify-center mb-4">
                  <Search className="w-8 h-8 text-white" />
                </div>
                <h2 className="text-2xl font-bold text-gray-900 mb-2">
                  Ask Anything About Your Documents
                </h2>
                <p className="text-gray-600 max-w-md">
                  Search through your knowledge base to find accurate answers with source citations.
                </p>
              </div>
            )}

            {messages.map((message) => (
              message.role === 'user'
                ? <UserMessage key={message.id} message={message} />
                : <AgentMessage key={message.id} message={message} />
            ))}

            {loading && <TypingIndicator />}
          </div>
        </ScrollArea>
      </div>

      {/* Search input area */}
      <div className="border-t border-gray-200 bg-white">
        <div className="max-w-4xl mx-auto px-6 py-4">
          <form onSubmit={handleSubmit} className="flex gap-3 items-end">
            <div className="flex-1">
              <Textarea
                ref={textareaRef}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="Ask anything about your documents..."
                className="min-h-[60px] max-h-[200px] resize-none border-gray-300 focus:border-[#4361ee] focus:ring-[#4361ee]"
                disabled={loading}
              />
            </div>
            <Button
              type="submit"
              disabled={!input.trim() || loading}
              className="h-[60px] px-6 bg-[#4361ee] hover:bg-[#3651de] text-white"
            >
              {loading ? (
                <Loader2 className="w-5 h-5 animate-spin" />
              ) : (
                <Search className="w-5 h-5" />
              )}
            </Button>
          </form>
          <p className="text-xs text-gray-500 mt-2 text-center">
            Press Enter to send, Shift + Enter for new line
          </p>
        </div>
      </div>
    </div>
  )
}
