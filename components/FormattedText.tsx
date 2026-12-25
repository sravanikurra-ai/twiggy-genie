// Genie sometimes writes **bold** and "* " bullets. Show them as bold text and "•" bullets.
// We build normal React elements, so nothing from the model is ever run as HTML.
export default function FormattedText({ text }: { text: string }) {
  const lines = text.split("\n").map((line) => line.replace(/^\s*[*-]\s+/, "• "));
  return (
    <>
      {lines.map((line, i) => (
        <span key={i}>
          {line.split(/(\*\*[^*]+\*\*)/g).map((piece, j) =>
            piece.length > 4 && piece.startsWith("**") && piece.endsWith("**") ? (
              <strong key={j}>{piece.slice(2, -2)}</strong>
            ) : (
              piece
            )
          )}
          {i < lines.length - 1 ? "\n" : ""}
        </span>
      ))}
    </>
  );
}