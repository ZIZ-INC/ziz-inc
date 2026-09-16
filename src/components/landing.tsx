"use client";
import { useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { useLandingMotion } from "./use-landing-motion";
import Link from "next/link";
import { ArrowUpRight, ArrowRight, Menu, X } from "lucide-react";
import { Brand } from "./brand";
import "./landing-motion.css";

const services = [
  [
    "Web",
    "web",
    "Корпоративные сайты, интернет-магазины, сервисы и веб-приложения.",
  ],
  [
    "Mobile",
    "mobile",
    "Нативные и кроссплатформенные приложения для iOS и Android.",
  ],
  [
    "AI",
    "ai",
    "AI, машинное обучение, Computer Vision и рекомендательные системы.",
  ],
  [
    "SaaS",
    "saas",
    "Разработка цифровых продуктов и сервисов — от концепции до запуска.",
  ],
];
const projects = [
  {
    title: "Fura24",
    image: "fura",
    type: "mobile",
    description:
      "Мобильная платформа для грузоперевозок с поиском заказов, управлением рейсами и отслеживанием маршрутов в реальном времени.",
    tags: ["Logistics", "Mobile App", "UX/UI Design"],
  },
  {
    title: "Let’s Car",
    image: "cars",
    type: "mobile",
    description:
      "Международный цифровой маркетплейс для поиска, покупки и продажи новых и подержанных автомобилей.",
    tags: ["Marketplace", "Mobile App", "UX/UI Design"],
  },
  {
    title: "Halal Damu",
    image: "halal",
    type: "mobile",
    description:
      "Единый цифровой портал для халал-сертификации, проверки компаний и получения информации о сертифицированных организациях.",
    tags: ["Certification", "Mobile App", "UX/UI Design"],
  },
  {
    title: "Erten Market",
    image: "erten",
    type: "web",
    description:
      "Интернет-магазин для пациентов медицинских учреждений с удобным каталогом товаров, поиском и оформлением заказов онлайн.",
    tags: ["E-commerce", "Web Platform", "UX/UI Design"],
  },
];
const benefits = [
  [
    "От идеи до запуска",
    "Ведём проект на всех этапах — анализируем задачу, проектируем, разрабатываем, тестируем и сопровождаем после релиза.",
  ],
  [
    "Технологическая экспертиза",
    "Используем современные технологии и опыт команды, чтобы создавать стабильные, быстрые и масштабируемые продукты.",
  ],
  [
    "Решение под задачу",
    "Не подстраиваем задачу под технологии. Изучаем бизнес-кейс и подбираем подход, который действительно подходит проекту.",
  ],
  [
    "Поддержка после релиза",
    "Остаёмся рядом после запуска: поддерживаем продукт, выпускаем обновления, исправляем ошибки и работаем над оптимизацией.",
  ],
];
const steps = [
  [
    "Оценка проекта",
    "Изучаем задачу, определяем цели и требования, оцениваем сроки, бюджет и необходимые ресурсы.",
  ],
  [
    "UX/UI дизайн",
    "Продумываем структуру и пользовательский путь, создаём прототипы, дизайн интерфейса и UI-kit.",
  ],
  [
    "Разработка",
    "Превращаем дизайн в работающий продукт: реализуем функционал, интеграции и необходимую инфраструктуру.",
  ],
  [
    "Тестирование",
    "Проверяем функциональность, стабильность и качество продукта вручную и с помощью автоматизированных тестов.",
  ],
  [
    "Релиз и поддержка",
    "Запускаем продукт поэтапно, контролируем стабильность, а после релиза продолжаем его развивать.",
  ],
];
function CTA({
  outline = false,
  wide = false,
}: {
  outline?: boolean;
  wide?: boolean;
}) {
  return (
    <Link
      href="/proposal"
      className={`button ${outline ? "outline" : ""} ${wide ? "wide" : ""}`}
    >
      Обсудить проект <ArrowRight size={21} />
    </Link>
  );
}
function SectionHeading({
  children,
  text,
}: {
  children: React.ReactNode;
  text: string;
}) {
  return (
    <div className="section-heading" data-reveal>
      <h2>{children}</h2>
      <p className="side-note">{text}</p>
    </div>
  );
}
export function Landing() {
  const [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);
  const [menu, setMenu] = useState(false);
  const [filter, setFilter] = useState("all");
  const root = useRef<HTMLElement>(null);
  useLandingMotion(root, filter);
  function changeFilter(next: string) {
    if (next === filter) return;
    if (
      document.startViewTransition &&
      !window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      document.startViewTransition(() => flushSync(() => setFilter(next)));
    } else setFilter(next);
  }
  return (
    <main className="landing" ref={root}>
      <a className="skip-link" href="#about">
        К содержимому
      </a>
      <section className="hero panel">
        <header className="header">
          <Brand />
          <nav className={menu ? "open" : ""} aria-label="Главная навигация">
            <a href="#about" onClick={() => setMenu(false)}>
              О нас
            </a>
            <a href="#projects" onClick={() => setMenu(false)}>
              Наши проекты
            </a>
            <a href="#process" onClick={() => setMenu(false)}>
              Этапы работ
            </a>
          </nav>
          <Link className="button outline header-contact" href="/proposal">
            Связаться <ArrowUpRight size={20} />
          </Link>
          <button
            className="icon-button menu-toggle"
            disabled={!ready}
            aria-label={menu ? "Закрыть меню" : "Открыть меню"}
            aria-expanded={menu}
            onClick={() => setMenu(!menu)}
          >
            {menu ? <X /> : <Menu />}
          </button>
        </header>
        <div className="hero-copy">
          <h1>
            Создаём <span>цифровые продукты</span>
            <br className="hero-title-break" /> от идеи <em>—</em> до запуска
          </h1>
          <p>
            Разрабатываем сайты, мобильные приложения, SaaS и
            <br className="desktop-break" /> AI-решения — от идеи до запуска и
            поддержки.
          </p>
          <div className="hero-actions">
            <CTA />
            <a href="#projects" className="button outline">
              Наши проекты
            </a>
          </div>
        </div>
        <p className="hero-aside left">
          Помогаем бизнесу расти с помощью современных технологий
        </p>
        <p className="hero-aside right">
          Надёжный технологический партнёр для вашего бизнеса
        </p>
        <div className="hero-tags">
          <span>WEB DEVELOPMENT</span>
          <i>•</i>
          <span>MOBILE APPS</span>
          <i>•</i>
          <span>AI SOLUTIONS</span>
          <i>•</i>
          <span>SAAS</span>
        </div>
      </section>
      <section id="about" className="services section-pad">
        <SectionHeading text="Используем современные технологии, чтобы создавать цифровые продукты, которые приносят реальную пользу бизнесу.">
          Создаём <span className="cyan">цифровые продукты</span> от идеи
          <br /> до запуска
        </SectionHeading>
        <div className="service-grid">
          {services.map(([name, image, description], i) => (
            <article className="service-card" key={name} data-reveal>
              <span className="service-number">0{i + 1}</span>
              <img
                src={`/assets/${image}.webp`}
                alt=""
                width="306"
                height="204"
              />
              <h3>
                0{i + 1} — {name}
              </h3>
              <p>{description}</p>
              <Link href={`/proposal?service=${name}`} className="text-link">
                Подробнее <ArrowUpRight size={22} />
              </Link>
            </article>
          ))}
        </div>
      </section>
      <section id="projects" className="projects panel section-pad">
        <SectionHeading text="Создаём цифровые продукты, которые решают реальные задачи бизнеса и помогают компаниям расти.">
          Проекты, которые
          <br /> говорят за нас
        </SectionHeading>
        <div className="filters" role="group" aria-label="Фильтр проектов">
          {[
            ["all", "Все"],
            ["mobile", "Мобильные приложения"],
            ["web", "Веб-дизайн"],
          ].map(([id, label]) => (
            <button
              key={id}
              aria-pressed={filter === id}
              disabled={!ready}
              className={filter === id ? "active" : ""}
              onClick={() => changeFilter(id)}
            >
              {label}
            </button>
          ))}
        </div>
        <div className="project-grid" data-reveal>
          {projects
            .filter((p) => filter === "all" || p.type === filter)
            .map((p) => (
              <article
                key={`${filter}-${p.title}`}
                className={`project-card ${p.image}`}
              >
                <h3>{p.title}</h3>
                <p>{p.description}</p>
                <img
                  src={`/assets/${p.image}.webp`}
                  alt={`Интерфейс ${p.title}`}
                  loading="lazy"
                  width="600"
                  height="500"
                />
                <div className="project-tags">
                  {p.tags.map((t) => (
                    <span key={t}>{t}</span>
                  ))}
                </div>
              </article>
            ))}
        </div>
        <CTA outline wide />
      </section>
      <section className="benefits section-pad">
        <SectionHeading text="Создаём цифровые продукты, которые решают реальные задачи бизнеса и помогают компаниям расти.">
          Почему нас <span>выбирают</span>
        </SectionHeading>
        <div className="benefit-grid">
          {benefits.map(([title, text], i) => (
            <article key={title} data-reveal tabIndex={0}>
              <div className="big-number">0{i + 1}</div>
              <h3>{title}</h3>
              <p>{text}</p>
            </article>
          ))}
        </div>
        <div className="partners" aria-label="Партнёры">
          {[
            ["astana", "Astana Hub"],
            ["nazarbayev", "Nazarbayev University"],
            ["halyk", "Halyk"],
            ["terricon", "Terricon Valley"],
          ].map(([src, alt]) => (
            <div key={src} data-reveal>
              <img
                src={`/assets/${src}.webp`}
                alt={alt}
                width="160"
                height="58"
                loading="lazy"
              />
            </div>
          ))}
        </div>
      </section>
      <section id="process" className="process panel section-pad">
        <SectionHeading text="От первой оценки до поддержки после запуска — выстраиваем понятный и последовательный процесс разработки.">
          Как превращаем
          <br /> идею в <span>продукт</span>
        </SectionHeading>
        <div className="timeline">
          {steps.map(([title, text], i) => (
            <article key={title}>
              <div className="step-content" data-reveal>
                <span>0{i + 1}</span>
                <h3>{title}</h3>
                <p>{text}</p>
              </div>
            </article>
          ))}
        </div>
      </section>
      <section className="technology section-pad">
        <div className="tech-art">
          <img
            src="/assets/technology.webp"
            alt="Web, Backend, Mobile, AI"
            loading="lazy"
            width="285"
            height="237"
          />
        </div>
        <div>
          <h2>
            <span>Технологии,</span> которые помогают создавать продукт
          </h2>
          <ul>
            <li>
              <span>WEB</span> React · Vue · TypeScript
            </li>
            <li>
              <span>BACKEND</span> Python · Django · FastAPI · Node.js
            </li>
            <li>
              <span>MOBILE</span> Flutter · Swift · Kotlin
            </li>
            <li>
              <span>AI</span> Machine Learning · Computer Vision · GPT
            </li>
          </ul>
        </div>
      </section>
      <footer id="contacts" className="footer panel">
        <div className="footer-grid">
          <div>
            <h2>
              Есть <span>идея</span> для проекта?
            </h2>
            <p>
              Создаём цифровые продукты,
              <br /> которые помогают бизнесу расти.
            </p>
            <CTA outline />
          </div>
          <div>
            <h3>Навигация</h3>
            <a href="#about">О нас</a>
            <a href="#projects">Наши проекты</a>
            <a href="#process">Этапы работ</a>
            <Link href="/proposal">Получить КП с AI</Link>
          </div>
          <div>
            <h3>Услуги</h3>
            {[
              "Web разработка",
              "Мобильная разработка",
              "AI решения",
              "UX/UI дизайн",
              "Тестирование",
              "Поддержка",
            ].map((t) => (
              <Link href="/proposal" key={t}>
                {t}
              </Link>
            ))}
          </div>
          <div>
            <h3>Связаться</h3>
            <a href="mailto:info@ziz.kz">info@ziz.kz</a>
            <a href="tel:+77029191540">+7 702 919 15 40</a>
            <p>Казахстан, Астана</p>
            <small>Контакты из шаблона КП</small>
          </div>
        </div>
        <div className="footer-bottom">
          <small>© {new Date().getFullYear()} ZIZ INC.</small>
          <Brand />
        </div>
      </footer>
    </main>
  );
}
