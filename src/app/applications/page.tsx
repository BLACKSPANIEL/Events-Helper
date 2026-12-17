import { createServerClient } from "@/lib/supabase/server";
import { getCurrentProfile, signOut } from "@/lib/auth";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Users,
  Server as ServerIcon,
  ShieldCheck,
  Rocket,
  Globe,
  ArrowRight,
  LogOut,
  User,
} from "lucide-react";
import type { Profile } from "@/types/database";

const CATEGORY_NAME = "event_helper";

interface ServerData {
  id: string;
  code: string;
  name: string;
  is_active: boolean;
}

interface SettingData {
  is_open: boolean;
  close_message: string | null;
  servers: { code: string } | null;
}

async function fetchPageData() {
  const supabase = createServerClient();

  const [serversRes, settingsRes] = await Promise.all([
    supabase
      .from("servers")
      .select("id, code, name, is_active")
      .eq("is_active", true)
      .order("name"),
    supabase
      .from("application_settings")
      .select("*, servers(code), application_categories(name)")
      .eq("application_categories.name", CATEGORY_NAME),
  ]);

  if (serversRes.error) {
    throw new Error("Не удалось загрузить список серверов");
  }

  const byServer: Record<string, SettingData> = {};
  (settingsRes.data ?? []).forEach((s) => {
    if (s.servers?.code) {
      byServer[s.servers.code] = s;
    }
  });

  return {
    servers: (serversRes.data ?? []) as ServerData[],
    settings: byServer,
  };
}

function HeaderNav({ profile }: { profile: Profile | null }) {
  return (
    <nav className="border-b border-border/50 bg-background/80 backdrop-blur sticky top-0 z-40">
      <div className="max-w-7xl mx-auto px-4 h-16 flex items-center justify-between">
        <Link href="/" className="flex items-center gap-2">
          <div className="h-8 w-8 rounded-xl bg-gradient-to-br from-primary via-secondary to-primary flex items-center justify-center text-white text-lg shadow-lg shadow-primary/20">
            <ServerIcon className="h-5 w-5" />
          </div>
          <span className="font-black text-xl tracking-tight">
            Region<span className="text-primary">RP</span> Helper
          </span>
        </Link>
        <div className="flex items-center gap-3">
          <Link
            href="/"
            className="px-4 py-2 rounded-xl border border-border/50 text-sm font-medium text-secondary-text hover:bg-surface hover:text-primary-text transition-colors"
          >
            Главная
          </Link>
          {profile ? (
            <>
              <Link
                href="/applications"
                className="px-4 py-2 rounded-xl border border-border/50 text-sm font-medium text-secondary-text hover:bg-surface hover:text-primary-text transition-colors"
              >
                Мои заявки
              </Link>
              <Button asChild size="sm">
                <Link href="/dashboard">
                  <User className="mr-2 h-4 w-4" />
                  {profile.full_name || "Кабинет"}
                </Link>
              </Button>
              <form action={signOut} method="POST">
                <Button variant="destructive" size="sm" className="h-9 px-3">
                  <LogOut className="mr-2 h-4 w-4" />
                  Выход
                </Button>
              </form>
            </>
          ) : (
            <>
              <Link
                href="/login"
                className="px-4 py-2 rounded-xl border border-border/50 text-sm font-medium text-secondary-text hover:bg-surface hover:text-primary-text transition-colors"
              >
                Войти
              </Link>
              <Button size="sm">Подать заявку</Button>
            </>
          )}
        </div>
      </div>
    </nav>
  );
}

function ServerCardSkeleton() {
  return (
    <Card className="p-6">
      <CardHeader>
        <div className="flex items-center justify-between gap-4">
          <div className="space-y-2">
            <Skeleton className="h-4 w-32" />
            <Skeleton className="h-3 w-48" />
          </div>
          <Skeleton className="h-8 w-20 rounded-full" />
        </div>
        <Skeleton className="mt-4 h-4 w-full" />
      </CardHeader>
      <CardContent className="py-4 space-y-3">
        <Skeleton className="h-4 w-2/3" />
        <Skeleton className="h-4 w-1/2" />
        <div className="flex items-center gap-2">
          <Skeleton className="h-10 w-10 rounded-full" />
          <Button className="w-full h-10 opacity-50 pointer-events-none">
            <Skeleton className="h-4 w-24" />
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

function ServerCard({
  server,
  setting,
  profile,
}: {
  server: ServerData;
  setting: SettingData | undefined;
  profile: Profile | null;
}) {
  const isOpen = setting?.is_open ?? false;
  const serverNumber = server.code === "nevsky" ? "1" : "2";
  const serverName =
    server.code === "nevsky" ? "Невский" : server.code === "baltyisky" ? "Балтийский" : server.name;

  return (
    <Link
      href={`/apply?server=${server.code}`}
      className="group relative flex flex-col gap-4 rounded-xl border border-border bg-card p-6 hover:border-primary/30 hover:shadow-lg hover:shadow-primary/10 transition-all duration-300"
      passHref
      prefetch={false}
    >
      <Button
        asChild
        variant="outline"
        size="icon"
        className="absolute top-4 right-4 p-2 hover:bg-primary/10 hover:text-primary transition-colors"
        disabled={!isOpen || !profile}
      >
        <ArrowRight className="h-4 w-4" />
      </Button>

      <div className="flex items-center gap-3">
        <div className="h-12 w-12 rounded-xl bg-gradient-to-br from-primary/10 to-secondary/10 flex items-center justify-center text-primary text-xl font-bold border border-primary/20">
          {serverNumber}
        </div>
        <div>
          <div className="font-bold text-primary-text">{serverName}</div>
          <div className="text-xs text-secondary-text">
            Игровой сервер №{serverNumber} · {server.code}
          </div>
        </div>
      </div>

      <div className="flex items-center justify-between">
        <div className="flex items-center gap-1">
          <Badge variant={isOpen ? "success" : "destructive"}>
            {isOpen ? "Набор открыт" : "Набор закрыт"}
          </Badge>
        </div>
        <div className="flex items-end gap-1">
          <span className="text-xs font-medium text-primary-text">
            {isOpen ? "Доступен" : "Закрыт"}
          </span>
        </div>
      </div>

      {setting?.close_message && !isOpen ? (
        <p className="text-xs text-secondary-text mt-1">
          {setting.close_message}
        </p>
      ) : (
        <p className="text-xs text-muted">
          Первой игровой сервер Region RP с активным сообществом.
        </p>
      )}

      <CardFooter className="flex items-center justify-between pt-0">
        <span className="text-xs text-muted">Сервер №{serverNumber}</span>
        <Button
          disabled={!isOpen || !profile}
          className="w-full"
          asChild
        >
          <a href={`/apply?server=${server.code}`}>
            {isOpen ? (profile ? "Подать заявку" : "Войти, чтобы подать") : "Набор закрыт"}
          </a>
        </Button>
      </CardFooter>
    </Link>
  );
}

function EmptyState() {
  return (
    <div className="flex flex-col items-center justify-center text-center py-20">
      <div className="w-16 h-16 rounded-xl bg-surface rounded-full flex items-center justify-center text-muted mb-4">
        <ServerIcon className="h-8 w-8" />
      </div>
      <h3 className="text-lg font-bold text-primary-text mb-2">
        Серверы недоступны
      </h3>
      <p className="text-secondary-text max-w-sm mb-8">
        Сейчас игровые серверы недоступны для подачи заявок.
      </p>
      <Button asChild>
        <Link href="/">На главную</Link>
      </Button>
    </div>
  );
}

function ErrorState({ onRetry }: { onRetry: () => void }) {
  return (
    <div className="flex flex-col items-center justify-center text-center py-20">
      <div className="w-16 h-16 rounded-xl bg-danger/10 rounded-full flex items-center justify-center text-danger mb-4">
        <ShieldCheck className="h-8 w-8" />
      </div>
      <h3 className="text-lg font-bold text-primary-text mb-2">
        Не удалось загрузить список серверов
      </h3>
      <p className="text-secondary-text max-w-sm mb-6">
        Попробуйте ещё раз или обратитесь в поддержку.
      </p>
      <Button onClick={onRetry} className="w-full sm:w-auto">
        Повторить
      </Button>
    </div>
  );
}

function BenefitsBlock() {
  const benefits = [
    {
      title: "Работа в команде",
      body: "Возможность работать с другими организаторами мероприятий Region RP.",
      icon: Users,
    },
    {
      title: "Организация мероприятий",
      body: "Создание интересных игровых событий и активностей.",
      icon: Rocket,
    },
    {
      title: "Развитие",
      body: "Получение опыта в организации и координации мероприятий.",
      icon: ShieldCheck,
    },
    {
      title: "Активное сообщество",
      body: "Возможность участвовать в жизни игрового сообщества.",
      icon: Globe,
    },
  ];

  return (
    <section className="py-20 px-4 border-t border-border/50">
      <div className="max-w-7xl mx-auto">
        <div className="text-center mb-16">
          <h2 className="text-3xl font-bold text-primary-text mb-4">
            Почему стоит стать Event Helper?
          </h2>
          <p className="text-secondary-text max-w-2xl mx-auto">
            Присоединяйтесь к команде организаторов и помогайте создавать
            яркие игровые события.
          </p>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {benefits.map((b) => (
            <Card key={b.title} className="p-6 hover:border-primary/30 transition-colors group">
              <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center text-primary mb-4 group-hover:bg-primary/20 transition-colors">
                <b.icon className="h-5 w-5" />
              </div>
              <h3 className="font-bold text-primary-text mb-2">{b.title}</h3>
              <p className="text-sm text-secondary-text leading-relaxed">
                {b.body}
              </p>
            </Card>
          ))}
        </div>
      </div>
    </section>
  );
}

function StagesBlock() {
  const stages = [
    "Подача заявки",
    "Проверка заявки",
    "Собеседование",
    "Вступление в команду",
  ];

  return (
    <section className="py-20 px-4 bg-surface/30">
      <div className="max-w-7xl mx-auto">
        <div className="text-center mb-12">
          <h2 className="text-3xl font-bold text-primary-text mb-4">
            Этапы рассмотрения заявки
          </h2>
          <p className="text-secondary-text">
            Четыре этапа от подачи до вступления в команду.
          </p>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          {stages.map((stage, i) => (
            <div key={stage} className="flex flex-col items-center gap-3">
              <div className="h-12 w-12 rounded-full border border-border bg-card flex items-center justify-center text-sm font-bold text-muted">
                {i + 1}
              </div>
              <p className="text-sm text-center text-secondary-text">{stage}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

export default async function ApplicationsPage() {
  const profile = await getCurrentProfile();

  let data;
  let error: string | undefined;
  try {
    data = await fetchPageData();
  } catch (err) {
    console.error("[applications] Failed to load server data:", err);
    error = "Не удалось загрузить список серверов";
  }

  const { servers, settings } = data ?? { servers: [], settings: {} };

  const activeServers = servers.filter((s) => s.is_active);
  const openCount = activeServers.filter((s) => settings[s.code]?.is_open).length;

  return (
    <main className="min-h-screen bg-background text-primary-text">
      <HeaderNav profile={profile} />

      <div className="max-w-7xl mx-auto px-4 py-12">
        <header className="mb-12">
          <div className="flex items-center gap-3 mb-4">
            <Badge variant="secondary" className="px-3 py-1.5 text-xs font-bold tracking-wider">
              Набор Event Helper
            </Badge>
            <div className="h-2 w-2 rounded-full bg-success animate-pulse" />
            <span className="text-sm text-secondary-text font-medium">
              Набор открыт на {openCount} сервере{openCount !== 1 && openCount !== 0 ? "ах" : ""}
            </span>
          </div>
          <h1 className="text-4xl md:text-5xl font-bold text-balance mb-6">
            Заявки и серверы
          </h1>
          <p className="text-lg text-secondary-text max-w-2xl">
            Выберите игровой сервер Region RP, ознакомьтесь с условиями набора
            и отправьте заявку на должность Event Helper.
          </p>
          <div className="mt-8 flex items-center gap-4 text-sm text-secondary-text">
            <div className="flex items-center gap-2">
              <ServerIcon className="h-4 w-4" />
              <span>Доступно серверов: <span className="text-primary-text font-medium">{activeServers.length}</span></span>
            </div>
            <div className="h-4 w-px bg-border" />
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-success" />
              <span>Набор открыт: <span className="text-primary-text font-medium">{openCount}</span></span>
            </div>
          </div>
        </header>

        {error ? (
          <ErrorState onRetry={() => window.location.reload()} />
        ) : activeServers.length === 0 ? (
          <EmptyState />
        ) : (
          <>
            <section className="mb-16">
              <h2 className="text-2xl font-bold text-primary-text mb-8">
                Выберите сервер
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {activeServers.map((server) => {
                  const setting = settings[server.code];
                  return (
                    <ServerCard
                      key={server.code}
                      server={server}
                      setting={setting}
                      profile={profile}
                    />
                  );
                })}
              </div>
            </section>

            <BenefitsBlock />
            <StagesBlock />

            <section className="py-16 border-t border-border/50">
              <div className="max-w-2xl mx-auto text-center">
                <h3 className="text-xl font-bold text-primary-text mb-4">
                  Готовы подать заявку?
                </h3>
                <p className="text-secondary-text mb-8">
                  Выберите сервер выше и нажмите «Подать заявку». Если у вас
                  нет аккаунта, вы будете перенаправлены на страницу входа.
                </p>
                <Button asChild className="w-full sm:w-auto shadow-lg shadow-primary/20">
                  <Link href="/login">Войти и подать заявку</Link>
                </Button>
              </div>
            </section>
          </>
        )}
      </div>
    </main>
  );
}
