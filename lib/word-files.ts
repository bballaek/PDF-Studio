export const WORD_ACCEPT =
  '.docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document';

export const LEGACY_DOC_MESSAGE =
  'Old .doc files aren’t supported. In Word, save it as .docx, then try again.';

export const isDocx = (file: File) => file.name.toLowerCase().endsWith('.docx');

export const isLegacyDoc = (file: File) => file.name.toLowerCase().endsWith('.doc');
