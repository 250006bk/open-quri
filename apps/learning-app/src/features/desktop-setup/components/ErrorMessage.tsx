interface ErrorMessageProps {
  id: string
  message: string
}

// 低いウィンドウでは、理由が枠の外に隠れる
const reveal = (element: HTMLElement | null) => element?.scrollIntoView({ block: 'nearest' })

export function ErrorMessage({ id, message }: Readonly<ErrorMessageProps>) {
  return (
    <p
      // 理由が変わるたびに作り直し、見える所まで送る
      key={message}
      ref={message ? reveal : undefined}
      id={id}
      role="alert"
      className="scroll-mb-6 text-sm leading-relaxed text-destructive empty:hidden"
    >
      {message}
    </p>
  )
}
