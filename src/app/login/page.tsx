import Link from "next/link";
import { signInWithPassword, signUp, requestPasswordReset } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

export const metadata = {
  title: "Вход — Region RP Helper",
  description: "Вход в личный кабинет Region RP Helper Application Center",
};

export default function LoginPage() {
  return (
    <main className="min-h-screen flex items-center justify-center bg-background px-4">
      <div className="w-full max-w-md">
        <div className="flex justify-center mb-6">
          <div className="flex items-center gap-2">
            <div className="h-8 w-8 rounded bg-primary flex items-center justify-center text-white text-lg">⚡</div>
            <span className="text-xl font-black tracking-tight text-primary-text">Region<span className="text-primary">RP</span> Helper</span>
          </div>
        </div>

        <Tabs defaultValue="login" className="w-full">
          <TabsList className="w-full grid-cols-3">
            <TabsTrigger value="login" className="w-full">Вход</TabsTrigger>
            <TabsTrigger value="register" className="w-wide">Регистрация</TabsTrigger>
            <TabsTrigger value="reset" className="w-wide">Восстановление</TabsTrigger>
          </TabsList>

          <TabsContent value="login" className="mt-4">
            <LoginForm />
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
      </div>
    </main>
  );
}

function LoginForm() {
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
