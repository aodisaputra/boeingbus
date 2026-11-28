"use client"

// icons
import { LogOut } from 'lucide-react'

// next
import { signOut } from "next-auth/react"

export default function LogoutButton() {
  return (
    <button
      onClick={() => signOut({ callbackUrl: '/masuk' })}
      className="flex w-full items-center cursor-pointer justify-center border border-gray-300 text-gray-700 gap-2 rounded-md px-3 py-2 text-sm hover:bg-gray-50 transition"
    >
      <LogOut size={18} />
      Log Out
    </button>
  )
}