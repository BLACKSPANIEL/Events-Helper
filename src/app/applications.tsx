import Link from "next/link";

export default function ApplicationsPage() {
  return (
    <main className="min-h-screen bg-background surface">
      <div className="max-w-7xl mx-auto px-4 py-12">
        <header className="mb-12">
          <h1 className="text-5xl md:text-7xl font-bold tracking-tight surface-text">
            Выбор направления
          </h1>
          <p className="text-lg md:text-xl text-secondary-text mt-4 max-w-2xl">
            Выберите игровой сервер и направление для подачи заявки.
          </p>
        </header>

        <section className="grid grid-cols-1 gap-6 md:grid-cols-2">
          <Link href="/applications/event-helper" className="group rounded-xl bg-surface p-8 hover:bg-primary/10 transition-colors">
            <div className="text-3xl md:text-4xl primary accent-strong">Event Helper</div>
            <h3 className="mt-4 text-xl font-bold">Стань частью команды Event Helper</h3>
            <p className="mt-2 text-secondary-text">Помогай создавать события, объединяй игроков</p>
            <p className="mt-4">
              <span className="text-success font-medium">Набор: </span>
              <span className="text-secondary-text" id="nevsky-status">Открыт</span>
            </p>
          </Link>

          <Link href="/applications/event-helper" className="group rounded-xl bg-surface p-8 hover:bg-primary/10 transition-colors">
            <div className="text-3xl md:text-4xl primary accent-strong">Администрация</div>
            <h3 className="mt-4 text-xl font-bold">Управление сервером</h3>
            <p className="mt-2 text-secondary-text">Кandidatura на административные права</p>
          </Link>

          <Link href="/applications" className="group rounded-xl bg-surface p-8 hover:bg-primary/10 transition-colors">
            <div className="text-3xl md:text-4xl primary accent-strong">Другие</div>
            <h3 className="mt-4 text-xl font-bold">Дополнительные направления</h3>
            <p className="mt-2 text-secondary-text">Расширение возможностей проекта</p>
          </Link>
        </section>
      </div>
    </main>
  );
}