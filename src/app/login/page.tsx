import Link from "next/link";
import { redirect } from "next/navigation";
import {
  signInWithPassword,
  signUp,
  requestPasswordReset,
  updatePassword,
} from "@/lib/auth";
import { getSafeRedirectPath } from "@/lib/redirect";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

export const metadata = {
  title: "Вход — Region RP Helper",
  description: "Вход в личный кабинет Region RP Helper Application Center",
};

function firstParam(value: string | string[] | undefined): string | null {
  if (Array.isArray(value)) return value[0] ?? null;
  return value ?? null;
}

export default function LoginPage({
  searchParams,
}: {
  searchParams?: Record<string, string | string[] | undefined>;
}) {
  const redirectTo = getSafeRedirectPath(
    firstParam(searchParams?.redirectTo) ?? firstParam(searchParams?.next)
  );
  const resetParam = firstParam(searchParams?.reset);
  const authError = firstParam(searchParams?.error);
  const showResetForm = resetParam === "true" || resetParam === "error";

  return (
    <main className="min-h-screen flex items-center justify-center bg-background px-4">
      <div className="w-full max-w-md">
        <div className="flex justify-center mb-6">
          <div className="flex items-center gap-2">
            <div className="h-8 w-8 rounded bg-primary flex items-center justify-center text-white text-lg">⚡</div>
            <span className="text-xl font-black tracking-tight text-primary-text">Region<span className="text-primary">RP</span> Helper</span>
          </div>
        </div>

        {authError && (
          <p
            role="alert"
            className="mb-4 rounded-lg border border-danger/40 bg-danger/10 px-4 py-3 text-sm text-danger"
          >
            Не удалось завершить вход. Попробуйте ещё раз.
          </p>
        )}

        {resetParam === "success" ? (
          <Card>
            <CardHeader>
              <CardTitle>Пароль обновлён</CardTitle>
              <CardDescription>Теперь войдите с новым паролем.</CardDescription>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-muted">
                Если вы не запрашивали смену пароля, свяжитесь с администрацией.
              </p>
            </CardContent>
            <CardFooter>
              <Button asChild className="w-full">
                <Link href="/login">Перейти ко входу</Link>
              </Button>
            </CardFooter>
          </Card>
        ) : showResetForm ? (
          <ResetPasswordForm showError={resetParam === "error"} />
        ) : (
          <>
            <Tabs defaultValue="login" className="w-full">
              <TabsList className="w-full grid-cols-3">
                <TabsTrigger value="login" className="w-full">Вход</TabsTrigger>
                <TabsTrigger value="register" className="w-full">Регистрация</TabsTrigger>
                <TabsTrigger value="reset" className="w-full">Восстановление</TabsTrigger>
              </TabsList>

              <TabsContent value="login" className="mt-4">
                <LoginForm redirectTo={redirectTo} />
              </TabsContent>
              <TabsContent value="register" className="mt-4">
                <RegisterForm />
              </TabsContent>
              <TabsContent value="reset" className="mt-4">
                <ResetForm />
              </TabsContent>
            </Tabs>

            <p className="mt-6 text-center text-muted text-sm">
              Уже есть аккаунт?{" "}
              <Link href="/login" className="text-primary hover:text-primary-hover underline">
                Войти
              </Link>
            </p>
          </>
        )}
      </div>
    </main>
  );
}

function LoginForm({ redirectTo }: { redirectTo: string }) {
  async function login(formData: FormData) {
    "use server";
    await signInWithPassword(formData);
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Вход в кабинет</CardTitle>
        <CardDescription>Введите почту и пароль от аккаунта Region RP</CardDescription>
      </CardHeader>
      <CardContent>
        <form action={login} className="space-y-4" method="POST">
          <input type="hidden" name="redirectTo" value={redirectTo} />
          <div className="space-y-2">
            <Label htmlFor="email">Почта</Label>
            <Input id="email" name="email" type="email" placeholder="name@example.com" required />
          </div>
          <div className="space-y-2">
            <Label htmlFor="password">Пароль</Label>
            <Input id="password" name="password" type="password" required />
          </div>
          <CardFooter>
            <Button type="submit" className="w-full">Войти</Button>
          </CardFooter>
        </form>
      </CardContent>
    </Card>
  );
}

function ResetPasswordForm({ showError }: { showError: boolean }) {
  async function savePassword(formData: FormData) {
    "use server";
    const result = await updatePassword(formData);
    if (result?.error) {
      redirect("/login?reset=error");
    }
    redirect("/login?reset=success");
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Новый пароль</CardTitle>
        <CardDescription>Введите новый пароль для вашего аккаунта Region RP.</CardDescription>
      </CardHeader>
      <CardContent>
        {showError && (
          <p
            role="alert"
            className="mb-4 rounded-lg border border-danger/40 bg-danger/10 px-4 py-3 text-sm text-danger"
          >
            Не удалось обновить пароль. Возможно, ссылка истекла — запросите восстановление заново.
          </p>
        )}
        <form action={savePassword} className="space-y-4" method="POST">
          <div className="space-y-2">
            <Label htmlFor="new-password">Новый пароль</Label>
            <Input
              id="new-password"
              name="password"
              type="password"
              autoComplete="new-password"
              minLength={6}
              required
            />
          </div>
          <CardFooter className="px-0 pb-0">
            <Button type="submit" className="w-full">Сохранить новый пароль</Button>
          </CardFooter>
        </form>
      </CardContent>
      <CardFooter className="pt-6">
        <p className="text-sm text-muted text-center w-full">
          Ссылка не работает?{" "}
          <Link href="/login" className="text-primary hover:text-primary-hover underline">
            Запросите восстановление заново
          </Link>
        </p>
      </CardFooter>
    </Card>
  );
}

function RegisterForm() {
  async function register(formData: FormData) {
    "use server";
    await signUp(formData);
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Регистрация</CardTitle>
        <CardDescription>Создайте аккаунт для подачи заявки</CardDescription>
      </CardHeader>
      <CardContent>
        <form action={register} className="space-y-4" method="POST">
          <div className="space-y-2">
            <Label htmlFor="email">Почта</Label>
            <Input id="email" name="email" type="email" placeholder="name@example.com" required />
          </div>
          <div className="space-y-2">
            <Label htmlFor="full_name">Имя / игровой ник</Label>
            <Input id="full_name" name="full_name" placeholder="Ivan_Petrov" required />
          </div>
          <div className="space-y-2">
            <Label htmlFor="password">Пароль</Label>
            <Input id="password" name="password" type="password" required />
          </div>
          <CardFooter>
            <Button type="submit" className="w-full">Создать аккаунт</Button>
          </CardFooter>
        </form>
      </CardContent>
      <CardFooter className="pt-6">
        <p className="text-sm text-muted text-center">
          Уже есть аккаунт?{" "}
          <Link href="/login" className="text-primary underline">
            Войти
          </Link>
        </p>
      </CardFooter>
    </Card>
  );
}

function ResetForm() {
  async function reset(formData: FormData) {
    "use server";
    await requestPasswordReset(formData);
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Восстановление доступа</CardTitle>
        <CardDescription>Укажите почту, чтобы получить инструкцию по сбросу пароля</CardDescription>
      </CardHeader>
      <CardContent>
        <form action={reset} className="space-y-4" method="POST">
          <div className="space-y-2">
            <Label htmlFor="email">Почта</Label>
            <Input id="email" name="email" type="email" placeholder="name@example.com" required />
          </div>
          <CardFooter>
            <Button type="submit" className="w-full">Отправить инструкцию</Button>
          </CardFooter>
        </form>
      </CardContent>
    </Card>
  );
}
