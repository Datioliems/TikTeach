import { TikTeachState } from '../types/tikteach';
import { createSeedStateCore } from './seedCore';
import parentStudentImg from '../assets/images/parent_student_warm_study_1796052778172.jpg';
import onlineTutorImg from '../assets/images/online_tutor_studio_session_1796052779041.jpg';
import emptyNotebookImg from '../assets/images/editorial_study_notebook_1796052779383.jpg';
import tutorAvatarImg from '../assets/images/vietnamese_tutor_headshot_1796052780803.jpg';
import ocrGuideImg from '../assets/images/ocr_card_capture_flatlay_1796052780155.jpg';
import operationsTeamImg from '../assets/images/tikteach_support_studio_1796052780890.jpg';

export const IMAGE_ASSETS = {
  parentStudent: parentStudentImg,
  onlineTutor: onlineTutorImg,
  emptyNotebook: emptyNotebookImg,
  tutorAvatar: tutorAvatarImg,
  ocrGuide: ocrGuideImg,
  operationsTeam: operationsTeamImg,
};

export const LEGACY_IMAGE_MAP: Record<string, string> = {
  '/src/assets/images/parent_student_warm_study_1796052778172.jpg': parentStudentImg,
  '/src/assets/images/online_tutor_studio_session_1796052779041.jpg': onlineTutorImg,
  '/src/assets/images/editorial_study_notebook_1796052779383.jpg': emptyNotebookImg,
  '/src/assets/images/vietnamese_tutor_headshot_1796052780803.jpg': tutorAvatarImg,
  '/src/assets/images/ocr_card_capture_flatlay_1796052780155.jpg': ocrGuideImg,
  '/src/assets/images/tikteach_support_studio_1796052780890.jpg': operationsTeamImg,
};

export function createSeedState(): TikTeachState {
  const base = createSeedStateCore();
  return {
    ...base,
    tutors: base.tutors.map((t) => ({
      ...t,
      avatarUrl: LEGACY_IMAGE_MAP[t.avatarUrl] || t.avatarUrl,
    })),
  };
}
