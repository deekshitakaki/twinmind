import { useCallback, useMemo, useRef, useState } from 'react'

type UseAudioChunksArgs = {
  chunkMs: number
  onChunk: (blob: Blob) => void | Promise<void>
  onError: (err: Error) => void
}

export function useAudioChunks({ chunkMs, onChunk, onError }: UseAudioChunksArgs) {
  const [isRecording, setIsRecording] = useState(false)
  const recorderRef = useRef<MediaRecorder | null>(null)
  const streamRef = useRef<MediaStream | null>(null)

  const supportedMime = useMemo(() => {
    const candidates = [
      'audio/webm;codecs=opus',
      'audio/webm',
      'audio/ogg;codecs=opus',
      'audio/ogg',
    ]
    return candidates.find((c) => MediaRecorder.isTypeSupported(c)) ?? ''
  }, [])

  const stop = useCallback(() => {
    try {
      recorderRef.current?.stop()
    } catch {
      // ignore
    }
    recorderRef.current = null
    streamRef.current?.getTracks().forEach((t) => t.stop())
    streamRef.current = null
    setIsRecording(false)
  }, [])

  const start = useCallback(async () => {
    try {
      if (isRecording) return
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      streamRef.current = stream

      const rec = new MediaRecorder(stream, supportedMime ? { mimeType: supportedMime } : undefined)
      recorderRef.current = rec

      rec.ondataavailable = (e) => {
        if (!e.data || e.data.size === 0) return
        void onChunk(e.data)
      }
      rec.onerror = () => onError(new Error('MediaRecorder error'))
      rec.onstop = () => {
        setIsRecording(false)
      }

      rec.start(chunkMs) // timeslice produces a chunk every chunkMs
      setIsRecording(true)
    } catch (e) {
      onError(e instanceof Error ? e : new Error('Microphone permission error'))
      stop()
    }
  }, [chunkMs, isRecording, onChunk, onError, stop, supportedMime])

  return { isRecording, start, stop, supportedMime }
}

