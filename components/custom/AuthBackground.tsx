export default function AuthBackground() {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
      <div className="absolute inset-0 bg-gradient-to-b from-gray-50/50 via-white to-gray-50/80" />
      <div className="absolute -left-32 -top-32 h-96 w-96 rounded-full bg-green-200/35 blur-[100px]" />
      <div className="absolute -bottom-32 -right-32 h-96 w-96 rounded-full bg-emerald-300/30 blur-[100px]" />
      <div className="absolute left-1/2 top-1/2 h-[550px] w-[550px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-green-50/50 blur-[130px]" />
      <div className="absolute inset-0 bg-[radial-gradient(#e5e7eb_1px,transparent_1px)] opacity-50 [background-size:24px_24px]" />
    </div>
  )
}
