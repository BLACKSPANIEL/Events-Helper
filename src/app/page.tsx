import { createServerClient } from "@/lib/supabase/server";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { getCurrentProfile } from "@/lib/auth";

const CATEGORY_NAME = "event_helper";

async function getIntakeStatus() {
  const supabase = createServerClient();
  const { data: servers } = await supabase
    .from("servers")
    .select("id, code, name, is_active")
    .eq("is_active", true)
    .order("name");

  const { data: settings } = await supabase
    .from("application_settings")
    .select("*, servers(code, name), application_categories(name)")
    .eq("application_categories.name", CATEGORY_NAME);

  const byServer: Record<string, any> = {};
  (settings ?? []).forEach((s) => {
    byServer[s.servers.code] = s;
  });

  return { servers: servers ?? [], settings: byServer };
}

export default async function HomePage() {
  const { servers, settings } = await getIntakeStatus();
  const profile = await getCurrentProfile();

  return (
    <main className="min-h-screen bg-background text-primary-text">
      <nav className="border-b border-border bg-background/80 backdrop-blur sticky top-0 z-40">
        <div className="max-w-7xl mx-auto px-4 h-16 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2 font-black text-xl tracking-tight">
            <span className="h-8 w-8 rounded bg-primary flex items-center justify-center text-white text-lg">⚡</span>
            Region<span className="text-primary">RP</span> Helper
          </Link>
          <div className="flex items-center gap-4">
            {profile ? (
              <>
                <Link href="/dashboard" className="text-sm font-medium text-muted hover:text-primary-text">
                  Кабинет
                </Link>
                <Button asChild>
                  <a href="/logout-action" className="text-sm">Выход</a>
                </Button>
              </>
            ) : (
              <>
                <Link href="/login" className="text-sm font-medium text-muted hover:text-primary-text">
                  Войти
                </Link>
                <Button>Подать заявку</Button>
              </>
            )}
          </div>
        </div>
      </nav>

      <section className="relative pt-24 pb-16 px-4 overflow-hidden">
        <div className="absolute inset-0 -z-10 bg-[url('https://images.unsplash.com/photo-1542751371-adc38448a05e?auto=format&fit=crop&w=1920&q=80')] bg-cover bg-center opacity-40 blur-sm" />
        <div className="max-w-7xl mx-auto">
          <div className="inline-flex items-center gap-2 rounded-full border border-primary/20 bg-primary/10 px-3 py-1 text-xs font-bold text-primary mb-6">
            <span className="h-1.5 w-1.5 rounded-full bg-success animate-pulse" />
            Набор открыт на сервере Невский
          </div>
          <h1 className="text-5xl md:text-7xl font-bold leading-[1.05] tracking-tight mb-6">
            Region RP <span className="text-primary">Helper</span>
            <br /> Application Center
          </h1>
          <p className="text-lg text-muted max-w-2xl mb-8">
            Единый центр приёма и рассмотрения заявок на должность
            Event Helper. Подайте заявку, пройдите собеседование и
            присоединитесь к команде организации ивентов на двух серверах.
          </p>
          <div className="flex flex-col sm:flex-row gap-4">
            <Button size="lg" className="w-full sm:w-auto">
              Подать заявку
            </Button>
            <Link href="/applications" className="px-6 py-3 rounded-xl border border-border bg-surface hover:bg-surface-hover text-sm font-medium">
                            Выбор сервера
          </Link>
          </div>

          <div className="mt-12 grid grid-cols-1 md:grid-cols-4 gap-6">
            {[
              { label: "Серверов", value: "2" },
              { label: "Статусов заявок", value: "8" },
              { label: "Ролей команды", value: "4" },
              { label: "Этапов отбора", value: "5" },
            ].map((s) => (
              <div key={s.label} className="rounded-xl border border-border bg-surface p-5">
                <div className="text-2xl font-bold text-primary-text">{s.value}</div>
                <div className="text-xs text-muted">{s.label}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="py-20 px-4 border-y border-border">
        <div className="max-w-7xl mx-auto">
          <h2 className="text-3xl font-bold mb-12">Выбор сервера и статус набора</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {servers.map((server) => {
              const setting = settings[server.code];
              const isOpen = setting?.is_open ?? false;
              return (
                <Link
                  key={server.code}
                  href="/apply"
                  className="group flex flex-col gap-4 rounded-xl border border-border bg-surface p-6 hover:border-primary/50 transition-colors"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="h-10 w-10 rounded-xl bg-primary/10 flex items-center justify-center text-primary text-xl font-bold">{server.code.toUpperCase().slice(0,1)}</div>
                      <div>
                        <div className="font-bold">{server.name}</div>
                        <div className="text-xs text-muted">Игровой сервер {server.code}</div>
                      </div>
                    </div>
                    <Badge variant={isOpen ? "success" : "destructive"}>
                      {isOpen ? "Набор открыт" : "Набор закрыт"}
                    </Badge>
                  </div>
                  <p className="text-sm text-muted">{setting?.close_message ?? "Приём заявок ведётся"}</p>
                  {profile ? (
                    <Button variant="outline" disabled={!isOpen} className="w-full">
                      {isOpen ? "Подать заявку" : "Набор закрыт"}
                    </Button>
                  ) : (
                    <Button variant="outline" disabled={!isOpen} className="w-full" asChild>
                      <a href="/login">Войти, чтобы подать</a>
                    </Button>
                  )}
                </Link>
              );
            })}
          </div>
        </div>
      </section>

      <section className="py-20 px-4 bg-surface/30">
        <div className="max-w-7xl mx-auto">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-12">
            <div>
              <h2 className="text-3xl font-bold">Требования к кандидатам</h2>
              <p className="text-muted">Что мы ожидаем от будущего Event Helper</p>
            </div>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {[
              {
                title: "Возраст 18+",
                body: "Строгое требование. Кандидаты младше 18 лет не рассматриваются.",
                icon: "🎂",
              },
              {
                title: "Активная игра",
                body: "Знание механик, правил сервера и игрового процесса Region RP.",
                icon: "🎮",
              },
              {
                title: "Опыт ивентов",
                body: "Проведение мероприятий в игре или в жизни. Опишите в заявке.",
                icon: "🎪",
              },
              {
                title: "Креативность",
                body: "Умение придумывать сценарии и нестандартные идеи.",
                icon: "💡",
              },
              {
                title: "Discord + микрофон",
                body: "Обязательны Discord и рабочий микрофон для координации.",
                icon: "🎧",
              },
              {
                title: "Ответственность",
                body: "Пунктуальность и выполнение взятых на себя обязательств.",
                icon: "⏰",
              },
            ].map((r) => (
              <Card key={r.title} className="p-6 hover:border-primary/40 transition-colors">
                <div className="text-2xl mb-4">{r.icon}</div>
                <h3 className="font-bold mb-2">{r.title}</h3>
                <p className="text-sm text-muted">{r.body}</p>
              </Card>
            ))}
          </div>
        </div>
      </section>

      <section className="py-20 px-4">
        <div className="max-w-7xl mx-auto">
          <h2 className="text-3xl font-bold mb-12 text-center">Этапы рассмотрения заявки</h2>
          <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
            {[
              "Подача заявки",
              "Проверка заявки",
              "Собеседование",
              "Пробное мероприятие",
              "Вступление в команду",
            ].map((stage, i) => (
              <div key={stage} className="flex flex-col items-center gap-3">
                <div className="h-10 w-10 rounded-full border border-border bg-surface flex items-center justify-center text-sm font-bold text-muted">
                  {i + 1}
                </div>
                <p className="text-sm text-center text-muted">{stage}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="py-16 px-4 border-t border-border">
        <div className="max-w-7xl mx-auto">
          <div className="rounded-xl border border-border bg-surface p-8 flex flex-col md:flex-row items-center justify-between gap-4">
            <div>
              <h3 className="font-bold text-lg">Остались вопросы?</h3>
              <p className="text-muted text-sm">Свяжитесь с командой Event Helper через Discord или Telegram.</p>
            </div>
            <div className="flex gap-3">
              <Link href="https://discord.gg/" target="_blank" rel="noopener">
                <Button variant="outline">Discord</Button>
              </Link>
              <Link href="https://t.me/region_media_bot" target="_blank" rel="noopener">
                <Button variant="outline">Telegram</Button>
              </Link>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
