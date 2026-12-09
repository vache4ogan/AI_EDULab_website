"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Eye, EyeOff, Loader2, LockKeyhole } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

interface FacultyLoginGateProps {
  demoPasswordMode: boolean;
}

export function FacultyLoginGate({ demoPasswordMode }: FacultyLoginGateProps) {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!password.trim()) {
      setError("Введите пароль доступа.");
      return;
    }

    setError(null);
    setIsSubmitting(true);
    try {
      const response = await fetch("/api/faculty/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });

      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        setError(data.error || "Неверный пароль доступа.");
        return;
      }

      toast.success("Доступ к разделу преподавателей открыт");
      router.refresh();
    } catch {
      setError("Ошибка соединения с сервером. Попробуйте снова.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="mx-auto flex max-w-md flex-col justify-center px-4 py-16 sm:py-24">
      <Card className="border-slate-200 shadow-xs">
        <CardHeader className="space-y-2">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-slate-100 text-slate-800 border border-slate-200">
            <LockKeyhole className="h-4.5 w-4.5" aria-hidden="true" />
          </div>
          <h1 className="text-xl font-semibold leading-snug tracking-tight text-slate-900">
            Кабинет преподавателей
          </h1>
          <CardDescription>
            Введите пароль лаборатории для управления проектами и заявками.
          </CardDescription>
        </CardHeader>

        <CardContent>
          <form onSubmit={handleSubmit} noValidate className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="faculty-password">Пароль</Label>
              <div className="relative">
                <Input
                  id="faculty-password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (error) setError(null);
                  }}
                  placeholder="Введите пароль"
                  aria-invalid={Boolean(error)}
                  aria-describedby={error ? "faculty-password-err" : undefined}
                  className="pr-10"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-pressed={showPassword}
                  aria-label={showPassword ? "Скрыть пароль" : "Показать пароль"}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              {error && (
                <p id="faculty-password-err" role="alert" className="text-xs text-red-600">
                  {error}
                </p>
              )}
            </div>

            <Button type="submit" className="w-full" disabled={isSubmitting}>
              {isSubmitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  Проверка...
                </>
              ) : (
                "Войти"
              )}
            </Button>

            {demoPasswordMode && (
              <p className="pt-1 text-center text-xs text-slate-500">
                Демо-режим · пароль:{" "}
                <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-slate-700">
                  innopolis-faculty-demo
                </code>
              </p>
            )}
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
