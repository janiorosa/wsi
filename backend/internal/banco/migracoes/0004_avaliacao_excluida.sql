-- Migração 0004: avaliação "excluída".
-- Quando o ADMIN retira da banca um examinador que já enviou a avaliação, ela não é apagada:
-- passa a "excluida" (fica como registro) e não entra na nota final, que considera somente
-- os membros ativos da banca. Se o docente voltar à banca, a avaliação volta a rascunho (pendente).
ALTER TABLE avaliacoes DROP CONSTRAINT IF EXISTS avaliacoes_estado_check;
ALTER TABLE avaliacoes ADD CONSTRAINT avaliacoes_estado_check CHECK (estado IN ('rascunho', 'finalizada', 'excluida'));
