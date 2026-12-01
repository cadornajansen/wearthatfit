"use client"
import { createContext, useContext } from "react"
import { studioAction, uploadImage } from "@/lib/studio-client"

// Keep the normal Studio transport as the default. An isolated renderer can
// supply local assets and in-memory responses without replacing window.fetch.
const services = {
  studioAction,
  uploadImage,
  request: (input: RequestInfo | URL, init?: RequestInit) => fetch(input, init),
  mediaUrl: (id: string) => "/api/media/" + id,
}
export const StudioServices = createContext(services)
export const useStudioServices = () => useContext(StudioServices)
