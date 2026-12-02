import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Alert, Box, Button, Card, Chip, Dialog, DialogActions, DialogContent, DialogTitle, FormControlLabel, Stack, Switch, Table, TableBody, TableCell, TableHead, TableRow, TextField, Tooltip, Typography } from '@mui/material';
import EventIcon from '@mui/icons-material/Event';
import GroupsIcon from '@mui/icons-material/Groups';
import { api } from '../../api/cliente';
import { Carregando, ErroCarregamento, EstadoChip, Titulo, Vazio } from '../../componentes/Comuns';
import { DialogoAssociarEvento, type TrabalhoAdmin } from '../../componentes/DialogoAssociarEvento';
import { DefinirBanca } from '../../componentes/DefinirBanca';
import { estadosTrabalho, rotulo } from '../../utilitarios/rotulos';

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
                    <Tooltip title={t.possuiAta ? 'O trabalho já possui ATA: o orientador precisa reiniciar o processo da ATA para alterar a banca.' : !t.orientadorId ? 'O trabalho ainda não possui orientador.' : ''}>
                      <span>
                        <Button size="small" variant={t.examinadores.length ? 'outlined' : 'contained'} startIcon={<GroupsIcon />} disabled={t.possuiAta || !t.orientadorId} onClick={() => setBanca(t)}>
                          {t.examinadores.length ? 'Alterar banca' : 'Definir banca'}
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
      <Dialog open={!!banca} onClose={() => setBanca(null)} maxWidth="sm" fullWidth>
        <DialogTitle>Banca avaliadora</DialogTitle>
        {banca && (
          <DialogContent>
            <Typography variant="body2" sx={{ mb: 1 }}><strong>{banca.aluno}</strong> — {banca.titulo || 'sem título'}</Typography>
            <Alert severity="info" sx={{ mb: 2 }}>O orientador ({banca.orientador}) integra a banca automaticamente. Escolha os examinadores.</Alert>
            <DefinirBanca contexto="admin" trabalhoId={banca.id} orientadorId={banca.orientadorId} examinadores={banca.examinadores}
              aoSalvar={() => { setBanca(null); void refetch(); }} />
          </DialogContent>
        )}
        <DialogActions><Button onClick={() => setBanca(null)}>Fechar</Button></DialogActions>
      </Dialog>
      <DialogoAssociarEvento aberto={!!editando} trabalho={editando} aoFechar={(salvou) => { setEditando(null); if (salvou) void refetch(); }} />
    </>
  );
}
