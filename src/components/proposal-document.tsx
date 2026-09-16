import { company, money, type Proposal } from "@/lib/proposal";
export function ProposalDocument({ proposal: p }: { proposal: Proposal }) {
  return (
    <article className="proposal-document">
      <div className="document-letterhead">
        <strong>{company.name}</strong>
        <p>{company.details}</p>
        <p>{company.contact}</p>
      </div>
      <div className="document-meta">
        <span>Исх. № {p.id.slice(0, 8).toUpperCase()}</span>
        <span>Дата {new Date(p.date).toLocaleDateString("ru-RU")} г.</span>
      </div>
      <h2>Коммерческое предложение</h2>
      <p>{company.introduction}</p>
      <h3>{p.title}</h3>
      <h4>Список оказываемых услуг:</h4>
      <h4>1. Общие требования</h4>
      <p>
        <strong>1.1 Платформа. </strong>
        {p.platform}
      </p>
      <h4>2. Функциональные требования</h4>
      <ol>
        {p.requirements.map((r, i) => (
          <li key={i}>{r}</li>
        ))}
      </ol>
      <h4>2. План-график работ и стоимость:</h4>
      <div className="table-scroll">
        <table>
          <thead>
            <tr>
              <th>№</th>
              <th>Этап</th>
              <th>Содержание работ</th>
              <th>Срок (р. д.)</th>
              <th>Стоимость, тг</th>
            </tr>
          </thead>
          <tbody>
            {p.stages.map((s, i) => (
              <tr key={i}>
                <td>{i + 1}</td>
                <td>
                  <strong>{s.name}</strong>
                </td>
                <td>{s.description}</td>
                <td>{s.days}</td>
                <td>{money(s.cost)}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <td colSpan={3}>Итого</td>
              <td>{p.days}</td>
              <td>{money(p.total)}</td>
            </tr>
          </tfoot>
        </table>
      </div>
      <p>{company.terms}</p>
      <p>{company.note}</p>
      {p.assumptions.length > 0 && (
        <div className="assumptions">
          <strong>Допущения к оценке</strong>
          <ul>
            {p.assumptions.map((a, i) => (
              <li key={i}>{a}</li>
            ))}
          </ul>
        </div>
      )}
      <p className="document-signature">
        {company.director}
        <br />
        Подпись __________________ &nbsp; м.п.
      </p>
      <p className="document-disclaimer">
        {p.mode === "demo"
          ? "ДЕМОНСТРАЦИОННЫЙ ДОКУМЕНТ · Не является офертой"
          : "Предварительная оценка · Требует согласования с ZIZ INC."}
      </p>
    </article>
  );
}
