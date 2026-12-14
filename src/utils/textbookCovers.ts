export type TextbookSubjectKey =
  | 'toan'
  | 'ngu_van'
  | 'tieng_viet'
  | 'tieng_anh'
  | 'vat_li'
  | 'khoa_hoc_tu_nhien'
  | 'khoa_hoc'
  | 'lich_su'
  | 'lich_su_dia_li'
  | 'dao_duc'
  | 'tu_nhien_xa_hoi';

export interface TextbookCoverEntry {
  src: string;
  bookTitle: string;
  publisherSeries: string;
}

export interface ResolvedClassCover extends TextbookCoverEntry {
  alt: string;
  isExactMatch: boolean;
}

const TEXTBOOK_COVERS: Record<number, Partial<Record<TextbookSubjectKey, TextbookCoverEntry>>> = {
  1: {
    dao_duc: {
      src: '/assets/aistudio/Lop01-Dao-duc-1_18d67bea.jpg',
      bookTitle: 'Vở bài tập Đạo đức 1',
      publisherSeries: 'Kết nối tri thức với cuộc sống',
    },
    tieng_anh: {
      src: '/assets/aistudio/Lop01-Tieng-Anh-1-Global-Success_e8a0c350.webp',
      bookTitle: 'Tiếng Anh 1 — Global Success',
      publisherSeries: 'Sách học sinh',
    },
    tieng_viet: {
      src: '/assets/aistudio/Lop01-Tieng-Viet-1-Tap-1_c846b03b.jpg',
      bookTitle: 'Tiếng Việt 1 — Tập 1',
      publisherSeries: 'Kết nối tri thức với cuộc sống',
    },
    tu_nhien_xa_hoi: {
      src: '/assets/aistudio/Lop01-Tu-nhien-va-Xa-hoi-1_d197c407.webp',
      bookTitle: 'Tự nhiên và Xã hội 1',
      publisherSeries: 'Kết nối tri thức với cuộc sống',
    },
  },
  2: {
    dao_duc: {
      src: '/assets/aistudio/Lop02-Dao-duc-2_a519d10b.webp',
      bookTitle: 'Đạo đức 2',
      publisherSeries: 'Kết nối tri thức với cuộc sống',
    },
    tieng_anh: {
      src: '/assets/aistudio/Lop02-Tieng-Anh-2-Global-Success_bfa12b83.jpg',
      bookTitle: 'Tiếng Anh 2 — Global Success',
      publisherSeries: 'Sách học sinh',
    },
    tieng_viet: {
      src: '/assets/aistudio/Lop02-Tieng-Viet-2-Tap-1_7af149bc.webp',
      bookTitle: 'Tiếng Việt 2 — Tập 1',
      publisherSeries: 'Kết nối tri thức với cuộc sống',
    },
    toan: {
      src: '/assets/aistudio/Lop02-Toan-2-Tap-2_f2d00d1f.jpg',
      bookTitle: 'Toán 2 — Tập 2',
      publisherSeries: 'Kết nối tri thức với cuộc sống',
    },
    tu_nhien_xa_hoi: {
      src: '/assets/aistudio/Lop02-Tu-nhien-va-Xa-hoi-2_c4560b5b.jpg',
      bookTitle: 'Tự nhiên và Xã hội 2',
      publisherSeries: 'Kết nối tri thức với cuộc sống',
    },
  },
  3: {
    dao_duc: {
      src: '/assets/aistudio/Lop03-Dao-duc-3_90816522.jpg',
      bookTitle: 'Đạo đức 3',
      publisherSeries: 'Kết nối tri thức với cuộc sống',
    },
    tieng_anh: {
      src: '/assets/aistudio/Lop03-Tieng-Anh-3-Global-Success_46a08170.webp',
      bookTitle: 'Tiếng Anh 3 — Global Success',
      publisherSeries: 'Sách học sinh',
    },
    tieng_viet: {
      src: '/assets/aistudio/Lop03-Tieng-Viet-3-Tap-1_516086c4.jpg',
      bookTitle: 'Tiếng Việt 3 — Tập 1',
      publisherSeries: 'Kết nối tri thức với cuộc sống',
    },
    toan: {
      src: '/assets/aistudio/Lop03-Toan-3-Tap-1_9eb627e4.webp',
      bookTitle: 'Toán 3 — Tập 1',
      publisherSeries: 'Kết nối tri thức với cuộc sống',
    },
    tu_nhien_xa_hoi: {
      src: '/assets/aistudio/Lop03-Tu-nhien-va-Xa-hoi-3_7d635ef0.jpg',
      bookTitle: 'Tự nhiên và Xã hội 3',
      publisherSeries: 'Kết nối tri thức với cuộc sống',
    },
  },
  4: {
    khoa_hoc: {
      src: '/assets/aistudio/Lop04-Khoa-hoc-4_f58d3474.jpg',
      bookTitle: 'Khoa học 4',
      publisherSeries: 'Kết nối tri thức với cuộc sống',
    },
    lich_su_dia_li: {
      src: '/assets/aistudio/Lop04-Lich-su-va-Dia-li-4_1fba6b58.webp',
      bookTitle: 'Lịch sử và Địa lí 4',
      publisherSeries: 'Kết nối tri thức với cuộc sống',
    },
    tieng_anh: {
      src: '/assets/aistudio/Lop04-Tieng-Anh-4-Global-Success-Sach-hoc-sinh-Tap-1_e12c33b2.jpg',
      bookTitle: 'Tiếng Anh 4 — Global Success (Tập 1)',
      publisherSeries: 'Sách học sinh',
    },
    tieng_viet: {
      src: '/assets/aistudio/Lop04-Tieng-Viet-4-Tap-1_5f21fd32.jpg',
      bookTitle: 'Tiếng Việt 4 — Tập 1',
      publisherSeries: 'Kết nối tri thức với cuộc sống',
    },
    toan: {
      src: '/assets/aistudio/Lop04-Toan-4-Tap-1_aea1e5a8.png',
      bookTitle: 'Toán 4 — Tập 1',
      publisherSeries: 'Kết nối tri thức với cuộc sống',
    },
  },
  5: {
    khoa_hoc: {
      src: '/assets/aistudio/Lop05-Khoa-hoc-5_cca8ba12.webp',
      bookTitle: 'Khoa học 5',
      publisherSeries: 'Kết nối tri thức với cuộc sống',
    },
    lich_su_dia_li: {
      src: '/assets/aistudio/Lop05-Lich-su-va-Dia-li-5_ca95ff11.jpg',
      bookTitle: 'Lịch sử và Địa lí 5',
      publisherSeries: 'Kết nối tri thức với cuộc sống',
    },
    tieng_anh: {
      src: '/assets/aistudio/Lop05-Tieng-Anh-5-Global-Success-Sach-hoc-sinh-Tap-2_47b7c334.webp',
      bookTitle: 'Tiếng Anh 5 — Global Success (Tập 2)',
      publisherSeries: 'Sách học sinh',
    },
    tieng_viet: {
      src: '/assets/aistudio/Lop05-Tieng-Viet-5-Tap-1_edf13f93.webp',
      bookTitle: 'Tiếng Việt 5 — Tập 1',
      publisherSeries: 'Kết nối tri thức với cuộc sống',
    },
    toan: {
      src: '/assets/aistudio/Lop05-Toan-5-Tap-1_3f490449.jpg',
      bookTitle: 'Toán 5 — Tập 1',
      publisherSeries: 'Kết nối tri thức với cuộc sống',
    },
  },
  6: {
    khoa_hoc_tu_nhien: {
      src: '/assets/aistudio/Lop06-Khoa-hoc-tu-nhien-6_bd3cb990.jpg',
      bookTitle: 'Khoa học tự nhiên 6',
      publisherSeries: 'Kết nối tri thức với cuộc sống',
    },
    lich_su_dia_li: {
      src: '/assets/aistudio/Lop06-Lich-su-va-Dia-li-6_f47ae0a5.jpg',
      bookTitle: 'Lịch sử và Địa lí 6',
      publisherSeries: 'Kết nối tri thức với cuộc sống',
    },
    ngu_van: {
      src: '/assets/aistudio/Lop06-Ngu-van-6-Tap-1_7bc2085d.jpg',
      bookTitle: 'Ngữ văn 6 — Tập 1',
      publisherSeries: 'Kết nối tri thức với cuộc sống',
    },
    tieng_anh: {
      src: '/assets/aistudio/Lop06-Tieng-Anh-6-Global-Success-Tap-2_26752136.jpg',
      bookTitle: 'Tiếng Anh 6 — Global Success (Tập 2)',
      publisherSeries: 'Sách học sinh',
    },
    toan: {
      src: '/assets/aistudio/Lop06-Toan-6_0b1f24df.jpg',
      bookTitle: 'Toán 6',
      publisherSeries: 'Kết nối tri thức với cuộc sống',
    },
  },
  7: {
    lich_su_dia_li: {
      src: '/assets/aistudio/Lop07-Lich-su-va-Dia-li-7_29cea1d1.jpg',
      bookTitle: 'Lịch sử và Địa lí 7',
      publisherSeries: 'Kết nối tri thức với cuộc sống',
    },
    ngu_van: {
      src: '/assets/aistudio/Lop07-Ngu-van-7-Tap-1_d621db40.png',
      bookTitle: 'Ngữ văn 7 — Tập 1',
      publisherSeries: 'Kết nối tri thức với cuộc sống',
    },
    tieng_anh: {
      src: '/assets/aistudio/Lop07-Tieng-Anh-7-Global-Success_b233b9ff.webp',
      bookTitle: 'Tiếng Anh 7 — Global Success',
      publisherSeries: 'Sách học sinh',
    },
    toan: {
      src: '/assets/aistudio/Lop07-Toan-7-Tap-1_3089d4f1.jpg',
      bookTitle: 'Toán 7 — Tập 1',
      publisherSeries: 'Kết nối tri thức với cuộc sống',
    },
  },
  8: {
    khoa_hoc_tu_nhien: {
      src: '/assets/aistudio/Lop08-Khoa-hoc-tu-nhien-8_0fff439c.jpg',
      bookTitle: 'Khoa học tự nhiên 8',
      publisherSeries: 'Kết nối tri thức với cuộc sống',
    },
    lich_su_dia_li: {
      src: '/assets/aistudio/Lop08-Lich-su-va-Dia-li-8_350cf7cd.jpg',
      bookTitle: 'Lịch sử và Địa lí 8',
      publisherSeries: 'Kết nối tri thức với cuộc sống',
    },
    ngu_van: {
      src: '/assets/aistudio/Lop08-Ngu-van-8-Tap-1_1bd5281b.png',
      bookTitle: 'Ngữ văn 8 — Tập 1',
      publisherSeries: 'Kết nối tri thức với cuộc sống',
    },
    toan: {
      src: '/assets/aistudio/Lop08-Toan-8-Tap-1_e4a11204.webp',
      bookTitle: 'Toán 8 — Tập 1',
      publisherSeries: 'Kết nối tri thức với cuộc sống',
    },
  },
  9: {
    khoa_hoc_tu_nhien: {
      src: '/assets/aistudio/Lop09-Khoa-hoc-tu-nhien-9_164fed13.jpg',
      bookTitle: 'Khoa học tự nhiên 9',
      publisherSeries: 'Kết nối tri thức với cuộc sống',
    },
    lich_su_dia_li: {
      src: '/assets/aistudio/Lop09-Lich-su-va-Dia-li-9_88436229.png',
      bookTitle: 'Lịch sử và Địa lí 9',
      publisherSeries: 'Kết nối tri thức với cuộc sống',
    },
    ngu_van: {
      src: '/assets/aistudio/Lop09-Ngu-van-9-Tap-1_98a53da6.jpg',
      bookTitle: 'Ngữ văn 9 — Tập 1',
      publisherSeries: 'Kết nối tri thức với cuộc sống',
    },
    tieng_anh: {
      src: '/assets/aistudio/Lop09-Tieng-Anh-9-Global-Success_6aafb76d.webp',
      bookTitle: 'Tiếng Anh 9 — Global Success',
      publisherSeries: 'Sách học sinh',
    },
    toan: {
      src: '/assets/aistudio/Lop09-Toan-9-Tap-1_d27b83ee.webp',
      bookTitle: 'Toán 9 — Tập 1',
      publisherSeries: 'Kết nối tri thức với cuộc sống',
    },
  },
  10: {
    lich_su: {
      src: '/assets/aistudio/Lop10-Lich-su-10_bacd4a07.webp',
      bookTitle: 'Lịch sử 10',
      publisherSeries: 'Kết nối tri thức với cuộc sống',
    },
    ngu_van: {
      src: '/assets/aistudio/Lop10-Ngu-van-10-Tap-1_1d00b568.webp',
      bookTitle: 'Ngữ văn 10 — Tập 1',
      publisherSeries: 'Kết nối tri thức với cuộc sống',
    },
    tieng_anh: {
      src: '/assets/aistudio/Lop10-Tieng-Anh-10-Global-Success_1bd91bf2.jpg',
      bookTitle: 'Tiếng Anh 10 — Global Success',
      publisherSeries: 'Sách học sinh',
    },
    toan: {
      src: '/assets/aistudio/Lop10-Toan-10-Tap-1_7c528054.jpg',
      bookTitle: 'Toán 10 — Tập 1',
      publisherSeries: 'Kết nối tri thức với cuộc sống',
    },
  },
  11: {
    lich_su: {
      src: '/assets/aistudio/Lop11-Lich-su-11_b6fd2ccd.png',
      bookTitle: 'Lịch sử 11',
      publisherSeries: 'Kết nối tri thức với cuộc sống',
    },
    ngu_van: {
      src: '/assets/aistudio/Lop11-Ngu-van-11-Tap-2_e714f9d2.webp',
      bookTitle: 'Ngữ văn 11 — Tập 2',
      publisherSeries: 'Kết nối tri thức với cuộc sống',
    },
    tieng_anh: {
      src: '/assets/aistudio/Lop11-Tieng-Anh-11-Global-Success_34b34f1c.jpg',
      bookTitle: 'Tiếng Anh 11 — Global Success',
      publisherSeries: 'Sách học sinh',
    },
    toan: {
      src: '/assets/aistudio/Lop11-Toan-11-Tap-1_59fb13ec.jpg',
      bookTitle: 'Toán 11 — Tập 1',
      publisherSeries: 'Kết nối tri thức với cuộc sống',
    },
  },
  12: {
    lich_su: {
      src: '/assets/aistudio/Lop12-Lich-su-12_6a0178ea.png',
      bookTitle: 'Lịch sử 12',
      publisherSeries: 'Kết nối tri thức với cuộc sống',
    },
    ngu_van: {
      src: '/assets/aistudio/Lop12-Ngu-van-12-Tap-1_11bd3ef5.webp',
      bookTitle: 'Ngữ văn 12 — Tập 1',
      publisherSeries: 'Kết nối tri thức với cuộc sống',
    },
    tieng_anh: {
      src: '/assets/aistudio/Lop12-Tieng-Anh-12-Global-Success_77a5d496.png',
      bookTitle: 'Tiếng Anh 12 — Global Success',
      publisherSeries: 'Sách học sinh',
    },
    toan: {
      src: '/assets/aistudio/Lop12-Toan-12-Tap-1_7ce5e697.webp',
      bookTitle: 'Toán 12 — Tập 1',
      publisherSeries: 'Kết nối tri thức với cuộc sống',
    },
    vat_li: {
      src: '/assets/aistudio/Lop12-Vat-li-12_8b4c9b85.webp',
      bookTitle: 'Vật lí 12',
      publisherSeries: 'Kết nối tri thức với cuộc sống',
    },
  },
};

function stripAccents(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .trim();
}

export function extractGradeNumber(grade: string): number {
  const match = grade.match(/\d+/);
  if (!match) return 9;
  const num = Number(match[0]);
  if (Number.isNaN(num)) return 9;
  return Math.max(1, Math.min(12, num));
}

function getCandidateSubjectKeys(subject: string, gradeNum: number): TextbookSubjectKey[] {
  const s = stripAccents(subject);

  if (s.includes('toan')) {
    return ['toan'];
  }
  if (s.includes('tin hoc') || s === 'tin') {
    return ['toan'];
  }
  if (s.includes('tieng anh') || s.includes('ielts') || s === 'anh') {
    return ['tieng_anh'];
  }
  if (s.includes('tieng viet') || s.includes('ngu van') || s === 'van') {
    return gradeNum <= 5 ? ['tieng_viet', 'ngu_van'] : ['ngu_van', 'tieng_viet'];
  }
  if (s.includes('vat ly') || s.includes('vat li') || s === 'ly' || s === 'li') {
    if (gradeNum <= 5) return ['khoa_hoc', 'tu_nhien_xa_hoi'];
    if (gradeNum <= 9) return ['khoa_hoc_tu_nhien', 'vat_li'];
    return ['vat_li', 'khoa_hoc_tu_nhien'];
  }
  if (s.includes('hoa') || s.includes('sinh') || s.includes('khoa hoc tu nhien')) {
    if (gradeNum <= 3) return ['tu_nhien_xa_hoi', 'khoa_hoc'];
    if (gradeNum <= 5) return ['khoa_hoc', 'khoa_hoc_tu_nhien'];
    return ['khoa_hoc_tu_nhien', 'vat_li'];
  }
  if (s.includes('khoa hoc')) {
    return gradeNum <= 5 ? ['khoa_hoc', 'khoa_hoc_tu_nhien'] : ['khoa_hoc_tu_nhien', 'khoa_hoc'];
  }
  if (s.includes('tu nhien va xa hoi')) {
    return ['tu_nhien_xa_hoi', 'khoa_hoc', 'khoa_hoc_tu_nhien'];
  }
  if (s.includes('dao duc')) {
    return ['dao_duc', 'tieng_viet'];
  }
  if (s.includes('lich su') || s.includes('dia li') || s.includes('dia ly') || s === 'su' || s === 'dia') {
    return gradeNum <= 9 ? ['lich_su_dia_li', 'lich_su'] : ['lich_su', 'lich_su_dia_li'];
  }

  return ['toan', 'ngu_van', 'tieng_anh'];
}

function findNearestGradeCover(
  gradeNum: number,
  keys: TextbookSubjectKey[]
): { entry: TextbookCoverEntry; exact: boolean } | null {
  for (const key of keys) {
    const exactEntry = TEXTBOOK_COVERS[gradeNum]?.[key];
    if (exactEntry) {
      return { entry: exactEntry, exact: true };
    }
  }

  // Search closest adjacent grade (preferring higher grade first, then lower)
  for (let delta = 1; delta <= 11; delta++) {
    for (const candidateGrade of [gradeNum + delta, gradeNum - delta]) {
      if (candidateGrade < 1 || candidateGrade > 12) continue;
      for (const key of keys) {
        const nearbyEntry = TEXTBOOK_COVERS[candidateGrade]?.[key];
        if (nearbyEntry) {
          return { entry: nearbyEntry, exact: false };
        }
      }
    }
  }

  return null;
}

export function getClassCoverImage(subject: string, grade: string): ResolvedClassCover {
  const gradeNum = extractGradeNumber(grade);
  const candidateKeys = getCandidateSubjectKeys(subject, gradeNum);
  const match = findNearestGradeCover(gradeNum, candidateKeys);

  if (match) {
    return {
      ...match.entry,
      alt: `Bìa sách giáo khoa ${match.entry.bookTitle} cho lớp ${subject} ${grade}`,
      isExactMatch: match.exact,
    };
  }

  const fallback = TEXTBOOK_COVERS[12].toan!;
  return {
    ...fallback,
    alt: `Bìa sách giáo khoa tham chiếu lớp ${subject} ${grade}`,
    isExactMatch: false,
  };
}
