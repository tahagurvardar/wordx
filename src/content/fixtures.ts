import { normalizeAnswer } from "@/domain/normalization";
import type { Difficulty, SupportedLocale, WordEntry } from "@/domain/types";
import { wordFixtureSchema } from "@/content/schema";

const FIXTURE_DATE = new Date("2026-01-01T00:00:00.000Z");

function word(
  id: string,
  language: SupportedLocale,
  answerDisplay: string,
  clue: string,
  category: string,
  difficulty: Difficulty,
): WordEntry {
  return {
    id,
    language,
    answerDisplay,
    answerNormalized: normalizeAnswer(answerDisplay, language),
    clue,
    category,
    difficulty,
    active: true,
    createdAt: FIXTURE_DATE,
    updatedAt: FIXTURE_DATE,
  };
}

const fixtureData: WordEntry[] = [
  word("tr-001", "tr", "ışık", "Karanlığı görünür hâle getiren enerji.", "bilim", "easy"),
  word("tr-002", "tr", "kalem", "Yazı yazmak için elde tutulan araç.", "nesne", "easy"),
  word("tr-003", "tr", "bulut", "Gökyüzündeki yoğun su damlacıkları topluluğu.", "doğa", "easy"),
  word("tr-004", "tr", "köprü", "İki yakayı birbirine bağlayan yapı.", "mimari", "easy"),
  word("tr-005", "tr", "pusula", "Yön bulmaya yardımcı olan araç.", "keşif", "medium"),
  word("tr-006", "tr", "gökkuşağı", "Yağmur sonrası ışığın oluşturduğu renk yayı.", "doğa", "medium"),
  word("tr-007", "tr", "kütüphane", "Kitapların düzenlenip okura sunulduğu yer.", "kültür", "medium"),
  word("tr-008", "tr", "bilgisayar", "Verileri komutlarla işleyen elektronik aygıt.", "teknoloji", "medium"),
  word("tr-009", "tr", "yansıma", "Işığın bir yüzeyden geri dönmesi olayı.", "bilim", "medium"),
  word("tr-010", "tr", "çözümleme", "Bir bütünü parçalarına ayırarak inceleme işi.", "düşünce", "hard"),
  word("tr-011", "tr", "öngörü", "Henüz gerçekleşmemiş bir durum için çıkarım.", "düşünce", "hard"),
  word("tr-012", "tr", "sürdürülebilirlik", "Kaynakları geleceği tüketmeden kullanma ilkesi.", "çevre", "hard"),
  word("en-001", "en", "light", "Energy that makes objects visible.", "science", "easy"),
  word("en-002", "en", "pencil", "A handheld tool with a graphite writing core.", "object", "easy"),
  word("en-003", "en", "cloud", "A visible mass of droplets in the sky.", "nature", "easy"),
  word("en-004", "en", "bridge", "A structure that carries a path over a gap.", "architecture", "easy"),
  word("en-005", "en", "compass", "An instrument that indicates direction.", "exploration", "medium"),
  word("en-006", "en", "rainbow", "A colored arc formed when light meets water drops.", "nature", "medium"),
  word("en-007", "en", "library", "A place where organized books are available to readers.", "culture", "medium"),
  word("en-008", "en", "keyboard", "A set of keys used to enter information.", "technology", "medium"),
  word("en-009", "en", "reflection", "The return of light from a surface.", "science", "medium"),
  word("en-010", "en", "analysis", "Detailed study by separating a whole into parts.", "thinking", "hard"),
  word("en-011", "en", "foresight", "The ability to anticipate what may happen.", "thinking", "hard"),
  word("en-012", "en", "sustainability", "Using resources without exhausting the future supply.", "environment", "hard"),
];

export const developmentWords: readonly WordEntry[] =
  wordFixtureSchema.parse(fixtureData);
