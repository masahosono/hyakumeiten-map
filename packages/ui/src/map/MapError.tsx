/** Error shown over the map area when the base map can't be loaded */
export default function MapError({ message }: { message: string }) {
  return (
    <div className="absolute inset-0 z-10 flex items-center justify-center p-6">
      <p className="max-w-md rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">{message}</p>
    </div>
  )
}
