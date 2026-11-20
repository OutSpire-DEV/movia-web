import { Check, ChevronDown, ChevronRight, Languages } from "lucide-react";

import { Header } from "../components/Header";
import { useViewer } from "../state/ViewerProvider";

export function CountrySetup({ onDone }: { onDone: () => void }) {
  const { preferences, updatePreferences } = useViewer();
  const { country, language } = preferences;
  const countries = [
    { name: "대한민국", flag: "🇰🇷", trend: "K-POP · 2.4K challenges" },
    { name: "미국", flag: "🇺🇸", trend: "Hip-hop · 1.8K challenges" },
    { name: "일본", flag: "🇯🇵", trend: "J-POP · 1.2K challenges" },
    { name: "프랑스", flag: "🇫🇷", trend: "House · 860 challenges" },
  ];
  return (
    <main className="country-setup">
      <div className="setup-progress">
        <i />
      </div>
      <Header title="기본 설정" right={<span className="flow-step">1 / 1</span>} />
      <section className="setup-copy">
        <p className="eyebrow">YOUR MOVIA</p>
        <h1>
          어디에서
          <br />
          춤추고 있나요?
        </h1>
        <p>내 지역의 인기 챌린지와 크리에이터를 먼저 보여드릴게요.</p>
      </section>
      <div className="country-options">
        {countries.map((item) => (
          <button
            type="button"
            key={item.name}
            className={country === item.name ? "active" : ""}
            aria-pressed={country === item.name}
            onClick={() => void updatePreferences({ ...preferences, country: item.name })}
          >
            <span>{item.flag}</span>
            <div>
              <b>{item.name}</b>
              <small>{item.trend}</small>
            </div>
            {country === item.name ? <Check size={17} /> : <ChevronRight size={17} />}
          </button>
        ))}
      </div>
      <label className="setup-language">
        <Languages size={18} />
        <span>
          <small>선호 언어</small>
          <b>{language}</b>
        </span>
        <select
          aria-label="앱 언어"
          value={language}
          onChange={(event) =>
            void updatePreferences({ ...preferences, language: event.target.value })
          }
        >
          <option>한국어</option>
          <option>English</option>
          <option>日本語</option>
        </select>
        <ChevronDown size={16} />
      </label>
      <div className="setup-action">
        <button type="button" className="primary-cta" onClick={onDone}>
          MOVIA 시작하기 <ChevronRight size={18} />
        </button>
        <p>국가와 선호 언어는 MY에서 변경할 수 있어요. 현재 화면은 한국어로 제공해요.</p>
      </div>
    </main>
  );
}
