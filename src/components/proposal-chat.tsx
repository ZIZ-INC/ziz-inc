"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowUp,
  ArrowUpRight,
  QrCode,
  Check,
  Download,
  FileText,
  LoaderCircle,
  Mic,
  Paperclip,
  Printer,
  RotateCcw,
  Sparkles,
  Square,
  X,
} from "lucide-react";
import { Brand } from "./brand";
import { ProposalDocument } from "./proposal-document";
import { money, type Proposal } from "@/lib/proposal";
import type { Payment, PaymentStatus } from "@/lib/server/payments";
import "./proposal.css";
import "./proposal-polish.css";

type Result = { proposal: Proposal; token: string };
type PaymentResult = { payment: Payment; token: string; qr: string };
type Recognition = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult:
    | ((event: {
        results: ArrayLike<ArrayLike<{ transcript: string }>>;
      }) => void)
    | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
};
async function post(url: string, data: unknown, form = false) {
  const response = await fetch(url, {
    method: "POST",
    ...(form
      ? { body: data as FormData }
      : {
          headers: { "content-type": "application/json" },
          body: JSON.stringify(data),
        }),
    signal: AbortSignal.timeout(120000),
  });
  const body = await response.json();
  if (!response.ok)
    throw new Error(body.error || "Не удалось выполнить запрос.");
  return body;
}
export function ProposalChat() {
  const [config, setConfig] = useState<{ ai: string; payment: string } | null>(
    null,
  );
  const [draft, setDraft] = useState("");
  const [messages, setMessages] = useState<string[]>([]);
  const [result, setResult] = useState<Result | null>(null);
  const [attachment, setAttachment] = useState<{
    name: string;
    text: string;
  } | null>(null);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [recording, setRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const [payment, setPayment] = useState<PaymentResult | null>(null);
  const [paymentOpen, setPaymentOpen] = useState(false);
  const [status, setStatus] = useState<PaymentStatus>("pending");
  const [remaining, setRemaining] = useState(300);
  const [consent, setConsent] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const textarea = useRef<HTMLTextAreaElement>(null);
  const bottom = useRef<HTMLDivElement>(null);
  const recorder = useRef<MediaRecorder | null>(null);
  const recognition = useRef<Recognition | null>(null);
  const stream = useRef<MediaStream | null>(null);
  const recordTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const active = useRef(true);

  useEffect(() => {
    active.current = true;
    fetch("/api/config")
      .then((r) => r.json())
      .then(setConfig)
      .catch(() =>
        setError("Не удалось получить настройки сервера. Обновите страницу."),
      );
    const service = new URLSearchParams(window.location.search).get("service");
    if (service && ["Web", "Mobile", "AI", "SaaS"].includes(service))
      setDraft(`Мне нужна разработка ${service}. `);
    return () => {
      active.current = false;
      recognition.current?.stop();
      if (recorder.current?.state === "recording") recorder.current.stop();
      stream.current?.getTracks().forEach((t) => t.stop());
      if (recordTimer.current) clearTimeout(recordTimer.current);
    };
  }, []);
  useEffect(() => {
    if (!messages.length) return;
    bottom.current?.scrollIntoView({
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
        ? "instant"
        : "smooth",
      block: "end",
    });
  }, [messages.length, result]);
  useEffect(() => {
    if (paymentOpen) dialogRef.current?.showModal();
    else dialogRef.current?.close();
  }, [paymentOpen]);
  useEffect(() => {
    if (!recording) return;
    const timer = setInterval(() => setRecordSeconds((s) => s + 1), 1000);
    return () => clearInterval(timer);
  }, [recording]);
  useEffect(() => {
    if (!payment || !paymentOpen || status !== "pending") return;
    let cancelled = false;
    let polling = false;
    const poll = async () => {
      if (polling) return;
      polling = true;
      try {
        const data = await post("/api/payment", {
          action: "status",
          token: payment.token,
        });
        if (!cancelled) setStatus(data.status);
      } catch (e) {
        if (!cancelled)
          setError(e instanceof Error ? e.message : "Ошибка проверки оплаты.");
      } finally {
        polling = false;
      }
    };
    const timer = setInterval(poll, 3000);
    const countdown = setInterval(
      () =>
        setRemaining(
          Math.max(0, Math.ceil((payment.payment.expires - Date.now()) / 1000)),
        ),
      1000,
    );
    void poll();
    return () => {
      cancelled = true;
      clearInterval(timer);
      clearInterval(countdown);
    };
  }, [payment, paymentOpen, status]);

  async function send() {
    if (busy || recording || !config) return;
    const message = [
      draft.trim(),
      attachment ? `Документ «${attachment.name}»:\n${attachment.text}` : "",
    ]
      .filter(Boolean)
      .join("\n\n");
    if (message.length < 10) {
      setError("Опишите проект подробнее — минимум 10 символов.");
      return;
    }
    if (!consent) {
      setError("Подтвердите согласие на обработку описания проекта.");
      return;
    }
    const history = [...messages, message];
    setBusy("Готовим коммерческое предложение…");
    setError("");
    try {
      const data = await post("/api/proposal", { messages: history });
      setMessages(history);
      setResult(data);
      setDraft("");
      setAttachment(null);
      setPayment(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Ошибка генерации.");
    } finally {
      setBusy("");
    }
  }
  async function upload(file: File) {
    if (busy) return;
    if (!/\.(pdf|docx|txt)$/i.test(file.name)) {
      setError("Выберите PDF, DOCX или TXT.");
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setError("Максимальный размер документа — 10 МБ.");
      return;
    }
    setBusy("Читаем документ…");
    setError("");
    try {
      const form = new FormData();
      form.append("file", file);
      setAttachment(await post("/api/upload", form, true));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Ошибка загрузки.");
    } finally {
      setBusy("");
      if (fileInput.current) fileInput.current.value = "";
    }
  }
  function stopRecording() {
    recognition.current?.stop();
    if (recorder.current?.state === "recording") recorder.current.stop();
    stream.current?.getTracks().forEach((t) => t.stop());
    if (recordTimer.current) clearTimeout(recordTimer.current);
    setRecording(false);
  }
  async function startRecording() {
    if (recording) {
      stopRecording();
      return;
    }
    setError("");
    setRecordSeconds(0);
    if (!consent) {
      setError(
        "Для распознавания голоса подтвердите согласие на обработку данных.",
      );
      return;
    }
    const browser = window as unknown as {
      SpeechRecognition?: new () => Recognition;
      webkitSpeechRecognition?: new () => Recognition;
    };
    const Speech = browser.SpeechRecognition || browser.webkitSpeechRecognition;
    if (config?.ai === "demo") {
      if (!Speech) {
        setError(
          "В этом браузере распознавание недоступно. Для записи с расшифровкой подключите Gemini на сервере либо откройте сайт в Chrome.",
        );
        return;
      }
      const speech = new Speech();
      recognition.current = speech;
      speech.lang = "ru-RU";
      speech.continuous = false;
      speech.interimResults = false;
      speech.onresult = (event) => {
        const text = Array.from(event.results)
          .map((r) => r[0].transcript)
          .join(" ");
        setDraft((d) => `${d} ${text}`.trim());
      };
      speech.onerror = (event) =>
        setError(
          event.error === "not-allowed"
            ? "Доступ к микрофону запрещён. Разрешите его в настройках браузера."
            : "Не удалось распознать речь. Попробуйте ещё раз или введите текст.",
        );
      speech.onend = () => {
        setRecording(false);
        if (recordTimer.current) clearTimeout(recordTimer.current);
      };
      try {
        speech.start();
        setRecording(true);
        recordTimer.current = setTimeout(stopRecording, 60000);
      } catch {
        setError("Микрофон недоступен. Проверьте настройки браузера.");
      }
      return;
    }
    try {
      if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder)
        throw new Error("Для микрофона нужен HTTPS и современный браузер.");
      stream.current = await navigator.mediaDevices.getUserMedia({
        audio: true,
      });
      if (!active.current) {
        stream.current.getTracks().forEach((t) => t.stop());
        return;
      }
      const mimeType = ["audio/webm", "audio/mp4"].find((type) =>
        MediaRecorder.isTypeSupported(type),
      );
      const media = new MediaRecorder(
        stream.current,
        mimeType ? { mimeType } : undefined,
      );
      recorder.current = media;
      const chunks: Blob[] = [];
      media.ondataavailable = (event) => {
        if (event.data.size) chunks.push(event.data);
      };
      media.onstop = async () => {
        stream.current?.getTracks().forEach((t) => t.stop());
        if (!active.current) return;
        setRecording(false);
        setBusy("Распознаём голос…");
        try {
          const form = new FormData();
          form.append(
            "file",
            new Blob(chunks, { type: media.mimeType }),
            "recording",
          );
          const data = await post("/api/transcribe", form, true);
          setDraft((d) => `${d} ${data.text}`.trim());
        } catch (e) {
          setError(e instanceof Error ? e.message : "Ошибка распознавания.");
        } finally {
          setBusy("");
        }
      };
      media.start();
      setRecording(true);
      recordTimer.current = setTimeout(stopRecording, 60000);
    } catch (e) {
      stream.current?.getTracks().forEach((t) => t.stop());
      setError(
        e instanceof Error && e.name === "NotAllowedError"
          ? "Разрешите доступ к микрофону в настройках браузера."
          : e instanceof Error
            ? e.message
            : "Микрофон недоступен.",
      );
    }
  }
  async function download() {
    if (!result) return;
    setBusy("Создаём DOCX…");
    setError("");
    try {
      const response = await fetch("/api/export", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ token: result.token }),
      });
      if (!response.ok) throw new Error((await response.json()).error);
      const url = URL.createObjectURL(await response.blob());
      const a = document.createElement("a");
      a.href = url;
      a.download = `ZIZ-КП-${result.proposal.id.slice(0, 8)}.docx`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Ошибка скачивания.");
    } finally {
      setBusy("");
    }
  }
  async function pay() {
    if (!result) return;
    setError("");
    if (payment) {
      setPaymentOpen(true);
      return;
    }
    setBusy("Создаём QR-код…");
    try {
      const data = await post("/api/payment", {
        action: "create",
        token: result.token,
      });
      setPayment(data);
      setRemaining(
        Math.max(0, Math.ceil((data.payment.expires - Date.now()) / 1000)),
      );
      setStatus("pending");
      setPaymentOpen(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Ошибка оплаты.");
    } finally {
      setBusy("");
    }
  }
  async function simulate() {
    if (!payment) return;
    setBusy("Проверяем платёж…");
    try {
      const data = await post("/api/payment", {
        action: "simulate",
        token: payment.token,
      });
      setPayment({ ...payment, token: data.token });
      setStatus(data.status);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Ошибка симуляции.");
    } finally {
      setBusy("");
    }
  }

  return (
    <main className="chat-page">
      <header className="chat-header">
        <Brand />
        <Link href="/" className="back-link">
          <ArrowLeft size={18} /> На главную
        </Link>
      </header>
      <div className="chat-layout">
        <aside className="chat-sidebar">
          <div className="studio-art" aria-hidden="true">
            <img src="/assets/ai.webp" alt="" width="350" height="240" />
          </div>
          <span className="eyebrow">ОТ ИДЕИ ДО ЗАПУСКА</span>
          <h1>
            Ваш проект.
            <br />
            Наш <span>план.</span>
          </h1>
          <p>
            Расскажите, что хотите создать. Подготовим коммерческое предложение
            с этапами, сроками и стоимостью.
          </p>
          <ol className="chat-steps">
            <li>
              <span>01</span>
              <div>
                <strong>Поделитесь идеей</strong>
                <p>Текст, документ или голос</p>
              </div>
            </li>
            <li>
              <span>02</span>
              <div>
                <strong>Получите предложение</strong>
                <p>По шаблону ZIZ INC.</p>
              </div>
            </li>
            <li>
              <span>03</span>
              <div>
                <strong>Начните проект</strong>
                <p>Скачайте КП и внесите предоплату</p>
              </div>
            </li>
          </ol>
          <div className="sidebar-note">
            <Sparkles size={20} />
            <p>Есть только идея? Этого достаточно, чтобы начать диалог.</p>
          </div>
          <a href="mailto:info@ziz.kz" className="manager-link">
            Или напишите нам →
          </a>
        </aside>
        <section
          className="chat-main"
          aria-label="Чат для получения коммерческого предложения"
        >
          <div className="chat-toolbar">
            <div>
              <span className="online-dot" />
              <strong>ZIZ Assistant</strong>
              <span className="mode-badge">
                {config
                  ? config.ai === "demo"
                    ? "Демо"
                    : "AI · Gemini"
                  : "Подключение…"}
              </span>
            </div>
            <button
              className="icon-button"
              title="Новый диалог"
              aria-label="Новый диалог"
              disabled={!!busy || recording}
              onClick={() => {
                setMessages([]);
                setResult(null);
                setPayment(null);
                setDraft("");
                setAttachment(null);
                setError("");
              }}
            >
              <RotateCcw size={17} />
            </button>
          </div>
          <div className="conversation">
            <div className="assistant-message">
              <span className="assistant-avatar">
                <Sparkles size={20} />
              </span>
              <div>
                <strong>Давайте создадим что-то полезное.</strong>
                <p>
                  Какую задачу должен решать ваш проект? Расскажите об
                  аудитории, нужных функциях и желаемых сроках — или прикрепите
                  готовое ТЗ.
                </p>
              </div>
            </div>
            {config?.ai === "demo" && (
              <p className="demo-notice">
                Демонстрационный режим: КП составляется по фиксированному
                алгоритму. Для AI-генерации требуется подключение провайдера.
              </p>
            )}
            {!messages.length && (
              <div className="suggestions">
                {[
                  "Интернет-магазин с каталогом и оплатой",
                  "Мобильное приложение для доставки",
                  "AI-ассистент для поддержки клиентов",
                ].map((text) => (
                  <button
                    key={text}
                    onClick={() => {
                      setDraft(`Нужен ${text.toLowerCase()}. `);
                      textarea.current?.focus();
                    }}
                  >
                    {text}
                    <ArrowUp size={16} />
                  </button>
                ))}
              </div>
            )}
            {messages.map((message, i) => (
              <div className="user-message" key={i}>
                <span>Вы · {i === 0 ? "Описание проекта" : "Уточнение"}</span>
                <p>
                  {message.length > 900 ? message.slice(0, 900) + "…" : message}
                </p>
              </div>
            ))}
            {result && (
              <div className="proposal-result">
                <div className="result-title">
                  <Check size={20} />
                  <strong>Предложение готово</strong>
                  <span>Можно уточнить в следующем сообщении</span>
                </div>
                <div className="proposal-overview">
                  <div>
                    <span>Стоимость проекта</span>
                    <strong>{money(result.proposal.total)}</strong>
                  </div>
                  <div>
                    <span>Срок разработки</span>
                    <strong>{result.proposal.days} дней</strong>
                  </div>
                  <div>
                    <span>Путь к запуску</span>
                    <strong>5 этапов</strong>
                  </div>
                </div>
                <div className="result-actions">
                  <button
                    className="button"
                    onClick={download}
                    disabled={!!busy}
                  >
                    <Download size={18} /> Скачать DOCX
                  </button>
                  <button
                    className="button outline"
                    onClick={() => window.print()}
                  >
                    <Printer size={18} /> PDF / печать
                  </button>
                  <button
                    className="button pay-button"
                    onClick={pay}
                    disabled={!!busy}
                  >
                    <span className="pay-brand">
                      <QrCode size={28} />
                      <span>
                        Kaspi <b>QR</b>
                      </span>
                    </span>
                    <span className="pay-details">
                      <strong>
                        {money(Math.ceil(result.proposal.total / 2))}
                      </strong>
                      <span>
                        {config?.payment === "mock"
                          ? "Тестовая оплата"
                          : "Предоплата 50%"}
                      </span>
                    </span>
                    <ArrowUpRight size={22} />
                  </button>
                </div>
                <p className="payment-caption">
                  Предоплата 50%.{" "}
                  {config?.payment === "mock"
                    ? "В деморежиме деньги не списываются."
                    : "Оплачивая, вы подтверждаете согласованные с менеджером объём и стоимость работ."}
                </p>
                <div
                  className="document-preview"
                  tabIndex={0}
                  role="region"
                  aria-label="Предпросмотр коммерческого предложения"
                >
                  <ProposalDocument proposal={result.proposal} />
                </div>
              </div>
            )}
            <div ref={bottom} />
          </div>
          <div className="composer-wrap">
            {error && (
              <div role="alert" className="error-message">
                {error}
                <button
                  onClick={() => setError("")}
                  aria-label="Закрыть сообщение об ошибке"
                >
                  <X size={16} />
                </button>
              </div>
            )}
            {busy && (
              <div role="status" className="busy-message">
                <LoaderCircle size={18} className="spin" />
                {busy}
              </div>
            )}
            {attachment && (
              <div className="attachment">
                <FileText size={18} />
                <span>
                  {attachment.name} ·{" "}
                  {attachment.text.length.toLocaleString("ru")} символов
                </span>
                <button
                  aria-label="Удалить документ"
                  onClick={() => setAttachment(null)}
                >
                  <X size={16} />
                </button>
              </div>
            )}
            <form
              className={`composer ${recording ? "is-recording" : ""}`}
              onSubmit={(e) => {
                e.preventDefault();
                void send();
              }}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                if (e.dataTransfer.files[0])
                  void upload(e.dataTransfer.files[0]);
              }}
            >
              <label className="sr-only" htmlFor="brief">
                Описание проекта
              </label>
              <textarea
                id="brief"
                ref={textarea}
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                placeholder={
                  recording
                    ? "Говорите, я слушаю…"
                    : "Расскажите о вашем проекте…"
                }
                rows={3}
                maxLength={12000}
                disabled={!!busy || recording || !config}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
                    e.preventDefault();
                    void send();
                  }
                }}
              />
              <div className="composer-tools">
                <div>
                  <input
                    type="file"
                    disabled={!!busy || recording || !config}
                    ref={fileInput}
                    accept=".pdf,.docx,.txt"
                    hidden
                    onChange={(e) => {
                      if (e.target.files?.[0]) void upload(e.target.files[0]);
                    }}
                  />
                  <button
                    type="button"
                    className="icon-button"
                    aria-label="Прикрепить документ"
                    title="PDF, DOCX, TXT до 10 МБ"
                    onClick={() => fileInput.current?.click()}
                    disabled={!!busy || recording || !config}
                  >
                    <Paperclip size={20} />
                  </button>
                  <button
                    type="button"
                    className={`icon-button ${recording ? "recording-button" : ""}`}
                    aria-label={
                      recording
                        ? "Остановить запись"
                        : "Записать голосовое сообщение"
                    }
                    onClick={startRecording}
                    disabled={!!busy || !config}
                  >
                    {recording ? <Square size={18} /> : <Mic size={20} />}
                  </button>
                  <span>
                    {recording
                      ? `Запись · ${recordSeconds} / 60 сек.`
                      : "PDF, DOCX, TXT · до 10 МБ"}
                  </span>
                </div>
                <button
                  className="send-button"
                  type="submit"
                  aria-label="Получить коммерческое предложение"
                  disabled={
                    !!busy ||
                    recording ||
                    !config ||
                    (!draft.trim() && !attachment)
                  }
                >
                  <ArrowUp size={23} />
                </button>
              </div>
            </form>
            <label className="consent">
              <input
                type="checkbox"
                disabled={!config}
                checked={consent}
                onChange={(e) => setConsent(e.target.checked)}
              />{" "}
              <span>
                Согласен на обработку ТЗ и голоса для подготовки КП.{" "}
                {config?.ai === "gemini"
                  ? "Текст и аудио передаются Google Gemini."
                  : "При голосовом вводе речь обрабатывает сервис браузера."}{" "}
                Не отправляйте конфиденциальные данные.
              </span>
            </label>
            <p className="composer-hint">
              AI может ошибаться. Сроки и стоимость требуют согласования с
              менеджером.
            </p>
          </div>
        </section>
      </div>
      <dialog
        ref={dialogRef}
        className="payment-dialog"
        aria-labelledby="payment-title"
        onCancel={() => setPaymentOpen(false)}
        onClose={() => setPaymentOpen(false)}
      >
        <button
          className="icon-button dialog-close"
          aria-label="Закрыть оплату"
          onClick={() => setPaymentOpen(false)}
        >
          <X size={20} />
        </button>
        {payment && (
          <>
            <span className="kaspi-label">
              <span className="kaspi-symbol">
                <QrCode size={25} />
              </span>{" "}
              Kaspi <b>QR</b>
            </span>
            <div className="payment-merchant">
              <span>Z</span>
              <div>
                <strong>ZIZ INC.</strong>
                <p>Разработка цифровых продуктов</p>
              </div>
            </div>
            <h2 id="payment-title">
              {status === "paid"
                ? "Оплата подтверждена"
                : "Предоплата за проект"}
            </h2>
            <p className="payment-amount">{money(payment.payment.amount)}</p>
            {payment.payment.mode === "mock" && (
              <p className="demo-notice">
                <b>ТЕСТОВЫЙ РЕЖИМ</b>
                <br />
                Этот QR-код не переводит деньги.
              </p>
            )}
            {status === "paid" ? (
              <div className="payment-success">
                <Check size={56} />
                <p>
                  {payment.payment.mode === "mock"
                    ? "Тестовый платёж успешно подтверждён."
                    : "Сайт получил подтверждение от платёжного шлюза."}
                </p>
              </div>
            ) : (
              <>
                <div
                  className={`qr-frame ${status !== "pending" ? "qr-inactive" : ""}`}
                >
                  <img
                    className="qr-image"
                    src={payment.qr}
                    width="250"
                    height="250"
                    alt={
                      payment.payment.mode === "mock"
                        ? "Демонстрационный QR-код"
                        : "QR-код для оплаты в Kaspi"
                    }
                  />
                </div>
                <p role="status">
                  {status === "pending"
                    ? `Ожидаем оплату · ${Math.floor(remaining / 60)}:${String(remaining % 60).padStart(2, "0")}`
                    : status === "expired"
                      ? "Время оплаты истекло."
                      : status === "failed"
                        ? "Платёж отклонён."
                        : "Статус неизвестен. Свяжитесь с менеджером перед повторной оплатой."}
                </p>
                {payment.payment.mode === "mock" && status === "pending" && (
                  <>
                    <p className="qr-instruction">
                      В реальном режиме: откройте приложение <b>Kaspi.kz</b>,
                      выберите Kaspi QR и наведите камеру на код.
                    </p>
                    <button
                      className="button wide"
                      disabled={!!busy}
                      onClick={simulate}
                    >
                      Симулировать успешную оплату
                    </button>
                  </>
                )}
                {payment.payment.mode === "gateway" && status === "pending" && (
                  <p>
                    Откройте Kaspi.kz и отсканируйте QR. Статус обновляется
                    автоматически.
                  </p>
                )}
                {status === "expired" && (
                  <button
                    className="button wide"
                    onClick={() => {
                      setPayment(null);
                      setPaymentOpen(false);
                    }}
                  >
                    Закрыть и создать новый QR
                  </button>
                )}
              </>
            )}
            {error && (
              <p className="error-message" role="alert">
                {error}
              </p>
            )}
            <div className="payment-receipt">
              <span>Назначение</span>
              <strong>Предоплата за проект · 50%</strong>
              <span>Заказ</span>
              <strong>{payment.payment.id.slice(0, 12)}</strong>
            </div>
          </>
        )}
      </dialog>
    </main>
  );
}
