import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Autocomplete, Box, Button, IconButton, List, ListItem, ListItemText, TextField, Typography } from '@mui/material';
import ArrowUpwardIcon from '@mui/icons-material/ArrowUpward';
import ArrowDownwardIcon from '@mui/icons-material/ArrowDownward';
import { api, mensagemDeErro } from '../api/cliente';
import type { DocenteResumo } from '../api/tipos';
import { useNotificar } from './Notificacoes';

// Designação dos examinadores (o orientador integra a banca automaticamente).
// Usado pelo orientador (contexto 'docente') e pelo ADMIN (contexto 'admin').
// `motivo` (somente ADMIN) é registrado na auditoria; `desabilitado` bloqueia o salvamento (ex.: motivo obrigatório não informado).
export function DefinirBanca({ contexto, trabalhoId, orientadorId, examinadores, aoSalvar, motivo, desabilitado }: {
  contexto: 'docente' | 'admin'; trabalhoId: string; orientadorId?: string | null; examinadores: DocenteResumo[]; aoSalvar: () => void;
  motivo?: string; desabilitado?: boolean;
}) {
  const notificar = useNotificar();
  const { data: docentes } = useQuery({ queryKey: [contexto, 'docentes'], queryFn: () => api.get<DocenteResumo[]>(`/${contexto}/docentes`) });
  const [escolhidos, setEscolhidos] = useState<DocenteResumo[]>([]);
  // Recarrega a seleção somente quando a banca salva muda (o array recebido pode ser recriado a cada renderização).
  const chaveBanca = examinadores.map((d) => d.id).join(',');
  useEffect(() => {
    setEscolhidos(examinadores);
  }, [chaveBanca]);
  const mover = (i: number, d: number) => {
    const n = [...escolhidos];
    const j = i + d;
    if (j < 0 || j >= n.length) return;
    [n[i], n[j]] = [n[j], n[i]];
    setEscolhidos(n);
  };
  return (
    <Box>
      <Typography fontWeight={700} sx={{ mb: 1 }}>Designar examinadores (na ordem: Examinador 1, 2, ...)</Typography>
      <Autocomplete multiple options={(docentes ?? []).filter((d) => d.id !== orientadorId)} value={escolhidos} onChange={(_, v) => setEscolhidos(v)}
        isOptionEqualToValue={(a, b) => a.id === b.id} getOptionLabel={(o) => o.nome} filterSelectedOptions
        renderInput={(p) => <TextField {...p} label="Docentes examinadores" placeholder="Digite o nome" />} />
      {escolhidos.length > 1 && (
        <List dense>
          {escolhidos.map((d, i) => (
            <ListItem key={d.id} secondaryAction={
              <>
                <IconButton size="small" aria-label="Subir" disabled={i === 0} onClick={() => mover(i, -1)}><ArrowUpwardIcon fontSize="small" /></IconButton>
                <IconButton size="small" aria-label="Descer" disabled={i === escolhidos.length - 1} onClick={() => mover(i, 1)}><ArrowDownwardIcon fontSize="small" /></IconButton>
              </>
            }>
              <ListItemText primary={`Examinador ${i + 1}: ${d.nome}`} />
            </ListItem>
          ))}
        </List>
      )}
      <Button sx={{ mt: 1 }} variant="contained" disabled={escolhidos.length === 0 || desabilitado} onClick={async () => {
        try { await api.put(`/${contexto}/trabalhos/${trabalhoId}/banca`, { examinadores: escolhidos.map((d) => d.id), motivo }); notificar('Banca salva.'); aoSalvar(); } catch (e) { notificar(mensagemDeErro(e), 'error'); }
      }}>Salvar banca</Button>
    </Box>
  );
}
