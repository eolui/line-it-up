/** A translated text with <c>code</c> and, for a given href, one <a>link</a>. */
export function RichText({ text, href }: { text: string; href?: string }): React.JSX.Element {
  return (
    <>
      {text.split(/(<c>.*?<\/c>|<a>.*?<\/a>)/).map((part, i) => {
        const inner = part.slice(3, -4)
        if (part.startsWith('<c>')) return <code key={i}>{inner}</code>
        if (part.startsWith('<a>'))
          return (
            <a key={i} href={href} target="_blank" rel="noreferrer">
              {inner}
            </a>
          )
        return part
      })}
    </>
  )
}
