"use client";
import { createContext, useContext } from "react";

export type SessionUser = { name: string; role: "medic" | "asistent" } | null;
const Ctx = createContext<SessionUser>(null);

export const SessionProvider = ({ user, children }: { user: SessionUser; children: React.ReactNode }) => <Ctx.Provider value={user}>{children}</Ctx.Provider>;
export const useSessionUser = () => useContext(Ctx);
