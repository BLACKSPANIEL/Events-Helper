import os

base = r'E:\KOD\VS\Event Helper\src\app'

# Create applications/page.tsx (directory may already exist)
app_dir = os.path.join(base, 'applications')
try:
    os.makedirs(app_dir)
except FileExistsError:
    pass

content = '''import Link from "next/link";

const servers = [
  {
    name: "Невский",
    number: 1,
    code: "nevsky",
    description: "Первый игровой сервер Region RP с активным сообществом.",
    status: "open",
    statusText: "Набор открыт",
  },
  {
    name: "Балтийский",
    number: 2,
    code: "baltyisky",
    description: "Второй игровой сервер Region RP с уникальной атмосферой.",
    status: "closed",
    statusText: "Набор закрыт",
    closeReason: "Временно приостановлен.",
  },
];

export default function ApplicationsPage() {
  return (
    <main className="min-h-screen bg-background surface">
      <div className="max-w-7xl mx-auto px-4 py-12">
        <header className="mb-12">
          <h1 className="text-5xl md:text-7xl font-bold tracking-tight text-primary-text">Выбор сервера</h1>
          <p className="text-lg text-secondary-text mt-4">Выберите сервер для подачи заявки Event Helper.</p>
        </header>
        <section className="grid grid-cols-1 gap-6 md:grid-cols-2">
          {servers.map((server) => (
            <Link
              key={server.code}
              href={"/applications/event-helper?server=" + server.code}
              className="group rounded-2xl bg-surface p-8 border border-secondary-surface/50 hover:border-primary/30"
            >
              <div className="flex items-start justify-between mb-4">
                <div>
                  <div className="flex items-center gap-2 mb-2">
                    <span className="text-2xl font-bold text-primary-text">{server.name}</span>
                    <span className="text-sm font-mono text-secondary-text">Сервер №{server.number}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className={server.status === "open" ? "w-2 h-2 rounded-full bg-success" : "w-2 h-2 rounded-full bg-danger"}></span>
                    <span className={server.status === "open" ? "text-sm font-medium text-success" : "text-sm font-medium text-danger"}>
                      {server.statusText}
                    </span>
                  </div>
                </div>
              </div>
              <p className="text-secondary-text mb-6">{server.description}</p>
              <div className="mt-auto">
                <button
                  className={server.status === "open" ? "w-full py-3 rounded-xl font-bold bg-primary text-white hover:bg-primary/90" : "w-full py-3 rounded-xl font-bold bg-secondary-surface text-secondary-text border border-secondary-surface"}
                  disabled={server.status === "closed"}
                >
                  {server.status === "open" ? "Подать заявку" : "Набор закрыт"}
                </button>
              </div>
            </Link>
          ))}
        </section>
      </div>
    </main>
  );
}
'''

with open(os.path.join(app_dir, 'page.tsx'), 'w', encoding='utf-8') as f:
    f.write(content)

print("applications/page.tsx created successfully")