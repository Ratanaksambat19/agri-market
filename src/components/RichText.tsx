/** Shows text between ** in bold, so translators work with one whole sentence. */
export function RichText({ text }: { text: string }) {
  return text
    .split("**")
    .map((part, index) => (index % 2 ? <strong key={index} className="font-semibold">{part}</strong> : part));
}
