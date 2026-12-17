"use client";

import { useState, useCallback, useEffect } from "react";
import { useSearchParams } from "next/navigation";
import { createDraftApplication, saveDraftAnswers, submitApplication, setConsent } from "@/services/applications";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectOption } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ArrowRight, ArrowLeft, Send, Clock, CheckCircle2, AlertCircle, Server } from "lucide-react";
import Link from "next/link";

const STEPS = [
  { id: 1, title: "Личная информация" },
  { id: 2, title: "Игровая информация" },
  { id: 3, title: "Опыт игры на Region RP" },
  { id: 4, title: "Опыт администрирования" },
  { id: 5, title: "Опыт проведения мероприятий" },
  { id: 6, title: "Мотивация" },
  { id: 7, title: "Дополнительная информация" },
  { id: 8, title: "Подтверждение данных" },
];

const SERVERS = [
  { code: "nevsky", name: "Невский" },
  { code: "baltyisky", name: "Балтийский" },
];

export default function ApplyPage() {
  const searchParams = useSearchParams();
  const urlServer = searchParams.get("server");

  const [step, setStep] = useState(1);
  const [draftId, setDraftId] = useState<string | null>(null);
  const [form, setForm] = useState<Record<string, any>>({
    nick: "", staticId: "", discord: "", age: "", server: "",
    rpExperience: "", hoursPerDay: "", regionRPExperience: "",
    adminExperience: "", eventExperience: "", motivation: "",
    additionalInfo: "", conflictSituation: "", consent: false, agreeRules: false,
  });
  const [status, setStatus] = useState<"idle" | "submitting" | "success" | "error">("idle");
  const [error, setError] = useState("");
  const [secretToken, setSecretToken] = useState("");
  const [draftSaving, setDraftSaving] = useState(false);
  const [selectedServer, setSelectedServer] = useState<string | null>(null);

  const setField = (name: string, value: any) =>
    setForm((prev) => ({ ...prev, [name]: value }));

  useEffect(() => {
    if (urlServer && SERVERS.some((s) => s.code === urlServer) && !selectedServer) {
      setSelectedServer(urlServer);
      setField("server", urlServer);
    }
  }, [urlServer, selectedServer]);

  const selectServer = (code: string) => {
    setSelectedServer(code);
    setField("server", code);
    setError("");
  };

  const goNext = useCallback(async () => {
    setError("");
    if (step === 1) {
      if (!form.nick || !form.staticId || !form.discord || !form.age || !form.server) {
        setError("Заполните все обязательные поля");
        return;
      }
      const ageN = Number(form.age);
      if (!ageN || ageN < 18 || ageN > 99) {
        setError("Возраст должен быть от 18 до 99");
        return;
      }
      setStatus("submitting");
      const fd = new FormData();
      fd.append("serverId", form.server);
      fd.append("applicantNickname", form.nick);
      fd.append("applicantStaticId", form.staticId);
      fd.append("applicantDiscord", form.discord);
      fd.append("applicantAge", String(ageN));
      const res: any = await createDraftApplication(fd);
      setStatus("idle");
      if (res.error) {
        setError(res.error);
        return;
      }
      setDraftId(res.application.id);
      setStep(2);
      return;
    }
    if (step === 8) {
      if (!form.consent || !form.agreeRules) {
        setError("Подтвердите достоверность данных и согласие");
        return;
      }
      if (!draftId) {
        setError("Черновик не найден");
        return;
      }
      setStatus("submitting");
      const consentFd = new FormData();
      consentFd.append("applicationId", draftId);
      consentFd.append("reglement_accepted", "true");
      consentFd.append("data_consent", "true");
      await setConsent(consentFd);
      const submitFd = new FormData();
      submitFd.append("applicationId", draftId);
      const res2: any = await submitApplication(submitFd);
      setStatus("idle");
      if (res2.error) {
        setError(res2.error);
        return;
      }
      setSecretToken(res2.secretToken || "");
      setStatus("success");
      return;
    }
    if (!draftId) {
      setError("Черновик не найден");
      return;
    }
    const fields = stepFieldsFor(step);
    const saves = fields.map((field) => {
      const fd = new FormData();
      fd.append("applicationId", draftId);
      fd.append("stepNumber", String(step));
      fd.append("fieldName", field);
      fd.append("fieldType", "textarea");
      fd.append("answerText", form[field] ?? "");
      return saveDraftAnswers(fd);
    });
    setDraftSaving(true);
    await Promise.all(saves);
    setDraftSaving(false);
    setStep(step + 1);
  }, [step, form, draftId]);

  const goPrev = () => setStep((p) => Math.max(1, p - 1));
  const current = STEPS[step - 1];
  const progress = ((step - 1) / (STEPS.length - 1)) * 100;

  return (
    <div className="min-h-screen bg-background">
      {status === "success" ? (
        <SuccessView draftId={draftId ?? ""} secretToken={secretToken} />
      ) : (
        <FormView
          step={step}
          current={current}
          progress={progress}
          form={form}
          setField={setField}
          selectServer={selectServer}
          selectedServer={selectedServer}
          status={status}
          error={error}
          draftId={draftId}
          draftSaving={draftSaving}
          goNext={goNext}
          goPrev={goPrev}
        />
      )}
    </div>
  );
}

function stepDescription(stepId: number): string {
  const map: Record<number, string> = {
    1: "Имя, статик-ID, Discord, возраст и выбор сервера.",
    2: "Опыт игры и время, готовое уделять роли.",
    3: "Ваш стаж на сервере Region RP.",
    4: "Опыт администрирования и модерации.",
    5: "Опыт организации и проведения ивентов.",
    6: "Что мотивирует вас на эту должность.",
    7: "Дополнительная информация и ситуация с конфликтом.",
    8: "Подтверждение достоверности данных и отправка.",
  };
  return map[stepId] ?? "";
}

function stepFieldsFor(step: number): string[] {
  const map: Record<number, string[]> = {
    2: ["rpExperience", "hoursPerDay"],
    3: ["regionRPExperience"],
    4: ["adminExperience"],
    5: ["eventExperience"],
    6: ["motivation"],
    7: ["additionalInfo", "conflictSituation"],
  };
  return map[step] ?? [];
}

function SuccessView({ draftId, secretToken }: { draftId: string; secretToken: string }) {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-background px-4">
      <Card className="w-full max-w-md text-center p-8">
        <div className="mx-auto mb-4">
          <CheckCircle2 className="h-12 w-12 text-success" />
        </div>
        <CardTitle className="text-2xl">Заявка отправлена</CardTitle>
        <CardDescription>Ваша заявка на должность Event Helper отправлена на рассмотрение.</CardDescription>
        {secretToken && (
          <div className="mt-6 p-4 rounded-xl border border-warning/20 bg-warning/5 text-warning text-sm text-left mb-4">
            <p className="font-bold mb-2">🔐 Секретный код (сохраните его)</p>
            <p className="font-mono font-bold">{secretToken}</p>
            <p className="text-xs text-muted mt-2">Код необходим для проверки статуса без входа. Сохраните его — показан один раз.</p>
          </div>
        )}
        <Button
          onClick={() => (window.location.href = "/application/" + draftId)}
          className="w-full"
        >
          Посмотреть заявку
        </Button>
      </Card>
    </div>
  );
}

type FormViewProps = {
  step: number;
  current: { id: number; title: string };
  progress: number;
  form: Record<string, any>;
  setField: (n: string, v: any) => void;
  selectServer: (code: string) => void;
  selectedServer: string | null;
  status: "idle" | "submitting" | "success" | "error";
  error: string;
  draftId: string | null;
  draftSaving: boolean;
  goNext: () => void | Promise<void>;
  goPrev: () => void;
};

function FormView({
  step, current, progress, form, setField, selectServer, selectedServer, status, error, draftId, draftSaving, goNext, goPrev,
}: FormViewProps) {
  return (
    <div className="min-h-screen bg-background">
      <nav className="border-b border-border bg-background/80 backdrop-blur sticky top-0 z-20">
        <div className="max-w-7xl mx-auto px-4 h-16 flex items-center justify-between">
          <Link href="/" className="font-black text-xl tracking-tight">
            Region<span className="text-primary">RP</span> Helper
          </Link>
          <Link href="/" className="text-sm text-muted">На главную</Link>
        </div>
      </nav>

      <div className="max-w-3xl mx-auto py-10 px-4">
        <div className="mb-8">
          <h1 className="text-3xl font-bold">Подача заявки</h1>
          <p className="text-muted">Event Helper · Многошаговая анкета · Черновик сохраняется</p>
        </div>

        <div className="mb-8">
          <div className="flex justify-between text-xs font-medium text-muted mb-2">
            <span>Этап {step} из {STEPS.length}</span>
            <span>{Math.round(progress)}%</span>
          </div>
          <div className="h-2 rounded-full bg-surface-hover overflow-hidden">
            <div className="h-full bg-primary transition-all duration-300" style={{ width: `${progress}%` }} />
          </div>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>{current.title}</CardTitle>
            <CardDescription>{stepDescription(current.id)}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            {status === "error" && (
              <div className="rounded-md border border-danger/50 bg-danger/10 p-4 text-danger text-sm">
                <AlertCircle className="h-4 w-4 mr-2" /> {error}
              </div>
            )}
            {step === 1 && <StepOneFields setField={setField} form={form} selectServer={selectServer} selectedServer={selectedServer} />}
            {step === 2 && (
              <div className="grid gap-4 md:grid-cols-2">
                <StepTextField name="rpExperience" label="Опыт на Region RP (сколько играете)" placeholder="Например: 1 год 3 месяца" form={form} setField={setField} />
                <StepTextField name="hoursPerDay" label="Часов в день готовы уделять" placeholder="Например: 3–4 часа" form={form} setField={setField} />
              </div>
            )}
            {step === 3 && <StepTextField name="regionRPExperience" label="Опыт игры на Region RP" placeholder="Опишите ваш опыт" form={form} setField={setField} />}
            {step === 4 && <StepTextArea name="adminExperience" label="Опыт администрирования" placeholder="Опыт администрирования/модерирования" form={form} setField={setField} />}
            {step === 5 && <StepTextArea name="eventExperience" label="Опыт проведения мероприятий" placeholder="Какие ивенты проводили" form={form} setField={setField} />}
            {step === 6 && <StepTextArea name="motivation" label="Почему хотите стать Event Helper?" placeholder="Ваша мотивация" form={form} setField={setField} />}
            {step === 7 && (
              <div className="space-y-4">
                <StepTextArea name="additionalInfo" label="Дополнительная информация" placeholder="Что ещё рассказать" form={form} setField={setField} />
                <StepTextArea name="conflictSituation" label="Действия при конфликте" placeholder="Как поступите при нарушении правил" form={form} setField={setField} />
              </div>
            )}
            {step === 8 && (
              <div className="space-y-4">
                <div className="flex items-start gap-3">
                  <Checkbox id="consent" checked={form.consent} onCheckedChange={(v) => setField("consent", v)} required />
                  <label className="text-sm leading-relaxed">Я подтверждаю, что указанные данные достоверны.</label>
                </div>
                <div className="flex items-start gap-3">
                  <Checkbox id="agreeRules" checked={form.agreeRules} onCheckedChange={(v) => setField("agreeRules", v)} required />
                  <label className="text-sm leading-relaxed">Я ознакомлен с регламентом и согласен на обработку персональных данных.</label>
                </div>
              </div>
            )}
          </CardContent>
          <CardFooter className="flex justify-between items-center">
            {step > 1 && (
              <Button variant="outline" onClick={goPrev} disabled={status === "submitting" || draftSaving}>
                <ArrowLeft className="mr-2 h-4 w-4" /> Назад
              </Button>
            )}
            <div className="flex gap-3">
              {step < STEPS.length && (
                <Button onClick={goNext} disabled={!stepValid() || status === "submitting" || draftSaving}>
                  {status === "submitting" || draftSaving ? "Сохранение..." : "Далее"}
                  <ArrowRight className="ml-2 h-4 w-4" />
                </Button>
              )}
              {step === STEPS.length && (
                <Button onClick={goNext} disabled={!stepValid() || status === "submitting"}>
                  <Send className="mr-2 h-4 w-4" /> Отправить заявку
                </Button>
              )}
            </div>
          </CardFooter>
        </Card>

        {draftId && status === "idle" && (
          <div className="mt-6 p-4 rounded-xl border border-success/20 bg-success/5 flex items-start gap-3 text-success text-sm">
            <Clock className="h-4 w-4 mt-0.5" />
            <div>
              <p className="font-bold">Черновик создан</p>
              <p className="text-muted">Ответы сохраняются. Продолжите заполнение.</p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function StepOneFields({ setField, form, selectServer, selectedServer }: { setField: (n: string, v: any) => void; form: Record<string, any>; selectServer: (code: string) => void; selectedServer: string | null }) {
  const selected = SERVERS.find((s) => s.code === selectedServer);
  return (
    <div className="grid gap-4 md:grid-cols-2">
      {selectedServer && selected && (
        <div className="md:col-span-2 p-4 rounded-xl border border-primary/20 bg-primary/5 flex items-center gap-3">
          <Server className="h-5 w-5 text-primary" />
          <div>
            <p className="font-bold text-primary-text">Выбран сервер: {selected.name}</p>
            <p className="text-xs text-muted">Код сервера будет сохранён в заявке.</p>
          </div>
        </div>
      )}
      <div className="space-y-2">
        <Label htmlFor="nick">Имя / ник в игре <span className="text-danger">*</span></Label>
        <Input id="nick" defaultValue={form.nick || ""} onChange={(e) => setField("nick", e.target.value)} required />
      </div>
      <div className="space-y-2">
        <Label htmlFor="staticId">Статик-ID <span className="text-danger">*</span></Label>
        <Input id="staticId" defaultValue={form.staticId || ""} onChange={(e) => setField("staticId", e.target.value)} required />
      </div>
      <div className="space-y-2">
        <Label htmlFor="discord">Discord <span className="text-danger">*</span></Label>
        <Input id="discord" defaultValue={form.discord || ""} onChange={(e) => setField("discord", e.target.value)} required />
      </div>
      <div className="space-y-2">
        <Label htmlFor="age">Возраст <span className="text-danger">*</span></Label>
        <Input id="age" type="number" min="18" max="99" defaultValue={form.age || ""} onChange={(e) => setField("age", e.target.value)} required />
      </div>
      {!selectedServer && (
        <div className="space-y-2 md:col-span-2">
          <Label htmlFor="server">Игровой сервер <span className="text-danger">*</span></Label>
          <Select id="server" value={form.server || ""} onChange={(e) => setField("server", e.target.value)} required>
            <SelectOption value="">Выберите сервер</SelectOption>
          </Select>
          <div className="flex flex-wrap gap-2 mt-2">
            {SERVERS.map((s) => (
              <button
                key={s.code}
                type="button"
                onClick={() => selectServer(s.code)}
                className={`flex items-center gap-2 px-3 py-2 rounded-md border text-sm transition-colors ${form.server === s.code || selectedServer === s.code ? "border-primary bg-primary/10 text-primary" : "border-border text-muted hover:border-primary/50"}`}
              >
                {s.name}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function stepValid(): boolean {
  return true;
}

function StepTextField({ name, label, placeholder, form, setField }: { name: string; label: string; placeholder: string; form: Record<string, any>; setField: (n: string, v: any) => void }) {
  return (
    <div className="space-y-2">
      <Label htmlFor={name}>{label}</Label>
      <Input id={name} defaultValue={form[name] || ""} onChange={(e) => setField(name, e.target.value)} placeholder={placeholder} required />
    </div>
  );
}

function StepTextArea({ name, label, placeholder, form, setField }: { name: string; label: string; placeholder: string; form: Record<string, any>; setField: (n: string, v: any) => void }) {
  return (
    <div className="space-y-2">
      <Label htmlFor={name}>{label}</Label>
      <Textarea id={name} defaultValue={form[name] || ""} onChange={(e) => setField(name, e.target.value)} placeholder={placeholder} required />
    </div>
  );
}
