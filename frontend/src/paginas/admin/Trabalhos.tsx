import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Alert, Box, Button, Card, Chip, Dialog, DialogActions, DialogContent, DialogTitle, FormControlLabel, Stack, Switch, Table, TableBody, TableCell, TableHead, TableRow, TextField, Tooltip, Typography } from '@mui/material';
import EventIcon from '@mui/icons-material/Event';
import GroupsIcon from '@mui/icons-material/Groups';
import { api, mensagemDeErro } from '../../api/cliente';
import { useNotificar } from '../../componentes/Notificacoes';
import { useConfirmar } from '../../componentes/Confirmacao';
import { Carregando, ErroCarregamento, EstadoChip, Titulo, Vazio } from '../../componentes/Comuns';
import { DialogoAssociarEvento, type TrabalhoAdmin } from '../../componentes/DialogoAssociarEvento';
import { DefinirBanca } from '../../componentes/DefinirBanca';
import { estadosAvaliacao, estadosTrabalho, rotulo } from '../../utilitarios/rotulos';

// Todos os TCCs: o ADMIN associa qualquer trabalho a um evento e designa a banca (como o orientador).
export function Trabalhos() {
  const [busca, setBusca] = useState('');
  const [semEvento, setSemEvento] = useState(false);
  const [editando, setEditando] = useState<TrabalhoAdmin | null>(null);
  const [banca, setBanca] = useState<TrabalhoAdmin | null>(null);
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['admin', 'trabalhos', 'lista', busca, semEvento],
    queryFn: () => api.get<TrabalhoAdmin[]>(`/admin/trabalhos?busca=${encodeURIComponent(busca)}${semEvento ? '&semEvento=1' : ''}`),
  });
  return (
    <>
      <Titulo titulo="Trabalhos (TCCs)" subtitulo="Associe qualquer trabalho a um evento e designe a banca avaliadora, como faria o orientador. Para evento já ocorrido, informe uma justificativa (exceção administrativa)." />
      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} alignItems={{ sm: 'center' }} sx={{ mb: 2 }}>
        <TextField size="small" label="Buscar por aluno ou título" value={busca} onChange={(e) => setBusca(e.target.value)} sx={{ minWidth: 320 }} />
        <FormControlLabel control={<Switch checked={semEvento} onChange={(_, v) => setSemEvento(v)} />} label="Somente trabalhos sem evento" />
      </Stack>
      {isLoading && <Carregando />}
      {error && <ErroCarregamento erro={error} />}
      {data && (data.length === 0 ? <Vazio>Nenhum trabalho encontrado.</Vazio> : (
        <Card><Box sx={{ overflowX: 'auto' }}>
          <Table>
            <TableHead><TableRow><TableCell>Trabalho</TableCell><TableCell>Aluno</TableCell><TableCell>Orientador</TableCell><TableCell>Evento</TableCell><TableCell>Banca (examinadores)</TableCell><TableCell>Situação</TableCell><TableCell /></TableRow></TableHead>
            <TableBody>
              {data.map((t) => (
                <TableRow key={t.id} hover>
                  <TableCell>{t.titulo || <em>sem título</em>}</TableCell>
                  <TableCell>{t.aluno}</TableCell>
                  <TableCell>{t.orientador ?? '—'}</TableCell>
                  <TableCell>
                    {t.evento ? <>{t.evento}{t.sessao && <Typography variant="caption" display="block">{t.sessao}</Typography>}</> : <Chip size="small" color="warning" variant="outlined" label="Sem evento" />}
                    {t.excecaoEventoPassado && <Tooltip title={t.excecaoEventoPassado}><Chip size="small" variant="outlined" label="Exceção" sx={{ ml: 1 }} /></Tooltip>}
                  </TableCell>
                  <TableCell>
                    {t.examinadores.length ? t.examinadores.map((d, i) => <Typography key={d.id} variant="body2">{i + 1}. {d.nome}</Typography>)
                      : <Chip size="small" color="warning" variant="outlined" label="Sem banca" />}
                  </TableCell>
                  <TableCell><EstadoChip estado={t.estado} rotulo={rotulo(estadosTrabalho, t.estado)} /></TableCell>
                  <TableCell align="right">
                    <Stack direction="row" spacing={1} justifyContent="flex-end">
                    <Tooltip title={!t.orientadorId ? 'O trabalho ainda não possui orientador.' : 'Banca, situação das avaliações e reabertura'}>
                      <span>
                        <Button size="small" variant={t.examinadores.length ? 'outlined' : 'contained'} startIcon={<GroupsIcon />} disabled={!t.orientadorId} onClick={() => setBanca(t)}>
                          {t.examinadores.length ? 'Banca e avaliações' : 'Definir banca'}
                        </Button>
                      </span>
                    </Tooltip>
                    <Tooltip title={t.possuiAta ? 'O trabalho já possui ATA: o orientador precisa reiniciar o processo da ATA para trocar o evento.' : ''}>
                      <span>
                        <Button size="small" variant={t.evento ? 'outlined' : 'contained'} startIcon={<EventIcon />} disabled={t.possuiAta} onClick={() => setEditando(t)}>
                          {t.evento ? 'Alterar evento' : 'Associar a evento'}
                        </Button>
                      </span>
                    </Tooltip>
                    </Stack>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Box></Card>
      ))}
      {banca && <DialogoBancaAdmin trabalho={banca} aoFechar={(alterou) => { setBanca(null); if (alterou) void refetch(); }} />}
      <DialogoAssociarEvento aberto={!!editando} trabalho={editando} aoFechar={(salvou) => { setEditando(null); if (salvou) void refetch(); }} />
    </>
  );
}

interface MembroAvaliacao { docenteId: string; nome: string; papel: 'orientador' | 'examinador' | 'removido'; ordem: number; estado: 'pendente' | 'rascunho' | 'finalizada' | 'excluida'; enviadaEm: string }

// O ADMIN vê a situação das avaliações (sem notas), reabre qualquer avaliação enviada e altera a banca
// em qualquer situação. Se houver ATA (mesmo assinada), ela é cancelada e precisará ser gerada de novo.
function DialogoBancaAdmin({ trabalho, aoFechar }: { trabalho: TrabalhoAdmin; aoFechar: (alterou: boolean) => void }) {
  const notificar = useNotificar();
  const confirmar = useConfirmar();
  const [alterou, setAlterou] = useState(false);
  const [motivo, setMotivo] = useState('');
  const { data, refetch } = useQuery({
    queryKey: ['admin', 'trabalhos', trabalho.id, 'avaliacoes'],
    queryFn: () => api.get<{ possuiAta: boolean; membros: MembroAvaliacao[] }>(`/admin/trabalhos/${trabalho.id}/avaliacoes`),
  });
  const avisoATA = 'A ATA atual será cancelada (inclusive as assinaturas já enviadas) e precisará ser gerada novamente pelo orientador.';
  const reabrir = async (m: MembroAvaliacao) => {
    const r = await confirmar({
      titulo: 'Reabrir avaliação',
      mensagem: <>Reabrir a avaliação de <strong>{m.nome}</strong>? Ela volta a ficar pendente e o docente precisará enviá-la novamente. {data?.possuiAta && <strong>{avisoATA}</strong>}</>,
      pedirMotivo: 'Motivo da reabertura', confirmar: 'Reabrir', perigoso: !!data?.possuiAta,
    });
    if (!r.confirmado) return;
    try {
      await api.post(`/admin/trabalhos/${trabalho.id}/avaliacoes/${m.docenteId}/reabrir`, { motivo: r.motivo });
      notificar('Avaliação reaberta: o docente precisa enviá-la novamente.');
      setAlterou(true);
      void refetch();
    } catch (e) { notificar(mensagemDeErro(e), 'error'); }
  };
  return (
    <Dialog open onClose={() => aoFechar(alterou)} maxWidth="md" fullWidth>
      <DialogTitle>Banca e avaliações</DialogTitle>
      <DialogContent dividers>
        <Typography variant="body2" sx={{ mb: 2 }}><strong>{trabalho.aluno}</strong> — {trabalho.titulo || 'sem título'}</Typography>
        <Typography fontWeight={700} sx={{ mb: 1 }}>Avaliações</Typography>
        {!data ? <Carregando /> : data.membros.length === 0 ? <Vazio>Banca ainda não designada.</Vazio> : (
          <Box sx={{ overflowX: 'auto', mb: 3 }}>
            <Table size="small">
              <TableHead><TableRow><TableCell>Membro</TableCell><TableCell>Papel</TableCell><TableCell>Avaliação</TableCell><TableCell /></TableRow></TableHead>
              <TableBody>
                {data.membros.map((m) => (
                  <TableRow key={`${m.papel}-${m.docenteId}`} sx={m.estado === 'excluida' ? { opacity: 0.6 } : undefined}>
                    <TableCell>{m.nome}</TableCell>
                    <TableCell>{m.papel === 'orientador' ? 'Orientador' : m.papel === 'removido' ? 'Retirado da banca' : `Examinador ${m.ordem}`}</TableCell>
                    <TableCell>
                      <EstadoChip estado={m.estado} rotulo={rotulo(estadosAvaliacao, m.estado)} />
                      {m.enviadaEm && <Typography variant="caption" display="block">enviada em {m.enviadaEm}</Typography>}
                    </TableCell>
                    <TableCell align="right">
                      {m.estado === 'finalizada' && <Button size="small" onClick={() => void reabrir(m)}>Reabrir</Button>}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Box>
        )}
        <Alert severity="info" sx={{ mb: 2 }}>
          O orientador ({trabalho.orientador}) integra a banca automaticamente. Ao retirar um examinador que já enviou a avaliação, ela fica como <strong>Excluída</strong> e não entra na nota final: contam somente as notas dos membros atuais da banca.
        </Alert>
        {data?.possuiAta && (
          <>
            <Alert severity="warning" sx={{ mb: 2 }}>{avisoATA}</Alert>
            <TextField fullWidth size="small" label="Motivo da alteração da banca" value={motivo} onChange={(e) => setMotivo(e.target.value)}
              helperText="Obrigatório quando já existe ATA (mínimo de 5 caracteres)." sx={{ mb: 2 }} />
          </>
        )}
        <DefinirBanca contexto="admin" trabalhoId={trabalho.id} orientadorId={trabalho.orientadorId} examinadores={trabalho.examinadores}
          motivo={motivo} desabilitado={!!data?.possuiAta && motivo.trim().length < 5}
          aoSalvar={() => aoFechar(true)} />
      </DialogContent>
      <DialogActions><Button onClick={() => aoFechar(alterou)}>Fechar</Button></DialogActions>
    </Dialog>
  );
}
