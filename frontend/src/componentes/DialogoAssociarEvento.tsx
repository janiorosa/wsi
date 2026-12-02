import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Alert, Autocomplete, Button, Dialog, DialogActions, DialogContent, DialogTitle, MenuItem, Stack, TextField } from '@mui/material';
import { api, ErroApi, mensagemDeErro } from '../api/cliente';
import type { Evento, SessaoEvento } from '../api/tipos';
import { useNotificar } from './Notificacoes';
import { estadosEvento, formatarData, rotulo } from '../utilitarios/rotulos';

export interface TrabalhoAdmin {
  id: string;
  titulo: string;
  aluno: string;
  orientadorId: string | null;
  orientador: string | null;
  examinadores: { id: string; nome: string }[];
  eventoId: string | null;
  evento: string | null;
  sessao: string | null;
  estado: string;
  excecaoEventoPassado: string;
  possuiAta: boolean;
}

const ESTADOS_SEM_RECEBER = ['rascunho', 'encerrado', 'publicado'];

// O ADMIN associa qualquer trabalho a um evento, como o orientador. Para evento já ocorrido ou que
// não está recebendo trabalhos, é exceção administrativa e exige justificativa (fica na auditoria).
// Uso: com `eventoId` fixo (página do evento, escolhe o trabalho) ou com `trabalho` fixo (escolhe o evento).
export function DialogoAssociarEvento({ aberto, eventoId, trabalho: trabalhoFixo, aoFechar }: {
  aberto: boolean; eventoId?: string; trabalho?: TrabalhoAdmin | null; aoFechar: (salvou: boolean) => void;
}) {
  const notificar = useNotificar();
  const [busca, setBusca] = useState('');
  const [trabalho, setTrabalho] = useState<TrabalhoAdmin | null>(null);
  const [evento, setEvento] = useState('');
  const [sessaoId, setSessaoId] = useState('');
  const [justificativa, setJustificativa] = useState('');
  const [erroJustificativa, setErroJustificativa] = useState('');
  const [salvando, setSalvando] = useState(false);

  useEffect(() => {
    if (aberto) {
      setTrabalho(trabalhoFixo ?? null);
      setEvento(eventoId ?? trabalhoFixo?.eventoId ?? '');
      setSessaoId('');
      setJustificativa('');
      setErroJustificativa('');
    }
  }, [aberto, eventoId, trabalhoFixo]);

  const { data: trabalhos } = useQuery({
    queryKey: ['admin', 'trabalhos', busca],
    queryFn: () => api.get<TrabalhoAdmin[]>(`/admin/trabalhos?busca=${encodeURIComponent(busca)}`),
    enabled: aberto && !trabalhoFixo,
  });
  const { data: eventos } = useQuery({ queryKey: ['admin', 'eventos', 'todos'], queryFn: () => api.get<Evento[]>('/admin/eventos'), enabled: aberto });
  const { data: detalhe } = useQuery({
    queryKey: ['admin', 'evento', evento],
    queryFn: () => api.get<{ evento: Evento; sessoes: SessaoEvento[] }>(`/admin/eventos/${evento}`),
    enabled: aberto && !!evento,
  });
  const sessoes = detalhe?.sessoes ?? [];
  const escolhido = detalhe?.evento;
  const excecao = !!escolhido && (!escolhido.futuro || ESTADOS_SEM_RECEBER.includes(escolhido.estado));

  const salvar = async () => {
    if (!trabalho) return;
    setSalvando(true);
    setErroJustificativa('');
    try {
      await api.post(`/admin/trabalhos/${trabalho.id}/evento`, { eventoId: evento, sessaoId, justificativa });
      notificar(evento ? (excecao ? 'Trabalho associado ao evento (exceção registrada na auditoria).' : 'Trabalho associado ao evento.') : 'Trabalho removido do evento.');
      aoFechar(true);
    } catch (e) {
      if (e instanceof ErroApi && e.campos.justificativa) setErroJustificativa(e.campos.justificativa);
      notificar(mensagemDeErro(e), 'error');
    } finally {
      setSalvando(false);
    }
  };

  const podeSalvar = !!trabalho && !salvando && (!excecao || justificativa.trim().length >= 10) && (sessoes.length === 0 || !evento || !!sessaoId);

  return (
    <Dialog open={aberto} onClose={() => aoFechar(false)} maxWidth="sm" fullWidth>
      <DialogTitle>Associar trabalho a evento</DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ mt: 1 }}>
          {trabalhoFixo ? (
            <TextField label="Trabalho" value={`${trabalhoFixo.aluno} — ${trabalhoFixo.titulo || 'sem título'}`} InputProps={{ readOnly: true }} />
          ) : (
            <Autocomplete options={trabalhos ?? []} value={trabalho} onChange={(_, v) => setTrabalho(v)} onInputChange={(_, v) => setBusca(v)} filterOptions={(x) => x}
              isOptionEqualToValue={(a, b) => a.id === b.id}
              getOptionLabel={(o) => `${o.aluno} — ${o.titulo || 'sem título'}${o.evento ? ` (atual: ${o.evento})` : ''}`}
              renderInput={(p) => <TextField {...p} label="Trabalho (busque por aluno ou título)" />} />
          )}
          {trabalho?.possuiAta && <Alert severity="warning">Este trabalho já possui ATA: para trocar o evento, o orientador precisa reiniciar o processo da ATA.</Alert>}
          {!eventoId && (
            <TextField select label="Evento" value={evento} onChange={(e) => { setEvento(e.target.value); setSessaoId(''); }}>
              <MenuItem value=""><em>Nenhum (remover do evento)</em></MenuItem>
              {(eventos ?? []).map((e) => (
                <MenuItem key={e.id} value={e.id}>{e.nome} {e.edicao} — {formatarData(e.dataApresentacao)} ({rotulo(estadosEvento, e.estado)})</MenuItem>
              ))}
            </TextField>
          )}
          {evento && sessoes.length > 0 && (
            <TextField select label="Sessão" value={sessaoId} onChange={(e) => setSessaoId(e.target.value)} helperText="Este evento possui sessões: escolha a sessão da apresentação.">
              {sessoes.map((s) => <MenuItem key={s.id} value={s.id}>{s.titulo} — {formatarData(s.data)} {s.horario}</MenuItem>)}
            </TextField>
          )}
          {excecao && (
            <>
              <Alert severity="warning">Este evento já ocorreu ou não está recebendo trabalhos. A associação será uma <strong>exceção administrativa</strong>, registrada na auditoria.</Alert>
              <TextField label="Justificativa" multiline minRows={2} value={justificativa} onChange={(e) => setJustificativa(e.target.value)}
                error={!!erroJustificativa} helperText={erroJustificativa || 'Mínimo de 10 caracteres.'} />
            </>
          )}
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={() => aoFechar(false)}>Cancelar</Button>
        <Button variant="contained" disabled={!podeSalvar} onClick={() => void salvar()}>{evento ? 'Associar' : 'Remover do evento'}</Button>
      </DialogActions>
    </Dialog>
  );
}
