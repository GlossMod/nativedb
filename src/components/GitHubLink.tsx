export default function GitHubLink({ className }: { className?: string }) {
  return (
    <a
      className={className}
      href="https://github.com/GlossMod/nativedb"
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Native DB · GitHub"
      title="Native DB · GitHub"
    >
      <i className="mdi mdi-github" aria-hidden="true" />
    </a>
  )
}
