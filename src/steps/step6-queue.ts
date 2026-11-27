import { namedPhotosFromSession } from '../services/fileNaming';
import { buildSensorSqlInsert } from '../services/sqlExport';
import { downloadFiles, photosToFiles } from '../services/shareService';
import { clearQueue, loadQueue, removeFromQueue } from '../services/storage';
import type { NamedPhoto } from '../types/sensor';
import type { Navigate } from './types';

function batchSqlFileName(): string {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  const ts = `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}`;
  return `lote_${ts}.txt`;
}

export async function renderQueue(container: HTMLElement, navigate: Navigate): Promise<void> {
  const queue = await loadQueue();

  const wrapper = document.createElement('div');
  wrapper.className = 'screen screen-queue';

  const title = document.createElement('h2');
  title.textContent = `Fila de sensores pendentes (${queue.length})`;

  const backBtn = document.createElement('button');
  backBtn.className = 'btn btn-secondary';
  backBtn.type = 'button';
  backBtn.textContent = 'Voltar ao início';
  backBtn.addEventListener('click', () => navigate('intro'));

  wrapper.append(title);

  if (queue.length === 0) {
    const emptyMsg = document.createElement('p');
    emptyMsg.className = 'muted';
    emptyMsg.textContent = 'Nenhum sensor pendente. Use "Salvar e cadastrar outro sensor" na tela final de um cadastro para acumular aqui.';
    wrapper.append(emptyMsg, backBtn);
    container.appendChild(wrapper);
    return;
  }

  const list = document.createElement('div');
  list.className = 'field-copy-list';

  for (const entry of queue) {
    const row = document.createElement('div');
    row.className = 'field-copy-row';

    const info = document.createElement('div');
    info.className = 'field-copy-info';
    const label = document.createElement('p');
    label.className = 'field-copy-label';
    label.textContent = entry.session.idSensor;
    const value = document.createElement('p');
    value.className = 'field-copy-value';
    const photoCount = Object.keys(entry.session.photos).length;
    value.textContent = `${new Date(entry.queuedAt).toLocaleString('pt-BR')} — ${entry.session.withPhotos ? `${photoCount}/6 fotos` : 'sem fotos'}`;
    info.append(label, value);

    const removeBtn = document.createElement('button');
    removeBtn.className = 'btn btn-small btn-secondary';
    removeBtn.type = 'button';
    removeBtn.textContent = 'Remover';
    removeBtn.addEventListener('click', async () => {
      if (!window.confirm(`Remover ${entry.session.idSensor} da fila? Isso apaga as fotos guardadas dele.`)) return;
      await removeFromQueue(entry.queueId);
      await renderQueue(container, navigate);
    });

    row.append(info, removeBtn);
    list.appendChild(row);
  }

  const photosCard = document.createElement('div');
  photosCard.className = 'card';
  const photosTitle = document.createElement('h3');
  photosTitle.textContent = 'Baixar fotos de todos';

  const allPhotos: NamedPhoto[] = queue.flatMap((q) => namedPhotosFromSession(q.session));

  const photosHint = document.createElement('p');
  photosHint.className = 'muted';
  photosHint.textContent =
    'As fotos vão para a pasta Downloads do celular. Depois abra o app OneDrive e use "Carregar" para enviá-las.';

  const photosBtn = document.createElement('button');
  photosBtn.className = 'btn btn-primary btn-large';
  photosBtn.type = 'button';
  photosBtn.textContent = `Baixar ${allPhotos.length} fotos`;
  photosBtn.disabled = allPhotos.length === 0;

  const photosStatus = document.createElement('p');
  photosStatus.className = 'status-text';

  photosBtn.addEventListener('click', async () => {
    photosBtn.disabled = true;
    photosStatus.className = 'status-text';
    photosStatus.textContent = `Baixando ${allPhotos.length} fotos...`;
    await downloadFiles(photosToFiles(allPhotos));
    photosBtn.disabled = false;
    photosStatus.textContent =
      'Fotos enviadas para Downloads. Se o Chrome perguntar sobre baixar vários arquivos, toque em Permitir.';
    photosStatus.className = 'status-text status-success';
  });

  photosCard.append(photosTitle, photosHint, photosBtn, photosStatus);

  const sqlCard = document.createElement('div');
  sqlCard.className = 'card';
  const sqlTitle = document.createElement('h3');
  sqlTitle.textContent = 'Baixar SQL combinado de todos';
  const sqlHint = document.createElement('p');
  sqlHint.className = 'muted';
  sqlHint.textContent = `Um único arquivo .txt com o INSERT de cada um dos ${queue.length} sensores da fila, salvo em Downloads.`;
  const sqlBtn = document.createElement('button');
  sqlBtn.className = 'btn btn-primary btn-large';
  sqlBtn.type = 'button';
  sqlBtn.textContent = 'Baixar SQL combinado';
  const sqlStatus = document.createElement('p');
  sqlStatus.className = 'status-text';
  sqlCard.append(sqlTitle, sqlHint, sqlBtn, sqlStatus);

  const clearBtn = document.createElement('button');
  clearBtn.className = 'btn btn-secondary';
  clearBtn.type = 'button';
  clearBtn.textContent = 'Limpar fila (depois de confirmar o envio)';
  const clearStatus = document.createElement('p');
  clearStatus.className = 'status-text';
  clearBtn.addEventListener('click', async () => {
    if (!window.confirm('Confirma que já enviou/salvou as fotos e o SQL? Isso apaga a fila e libera espaço no celular.')) return;
    await clearQueue();
    navigate('intro');
  });

  const actions = document.createElement('div');
  actions.className = 'actions';
  actions.append(backBtn, clearBtn);

  wrapper.append(list, photosCard, sqlCard, clearStatus, actions);
  container.appendChild(wrapper);

  sqlBtn.addEventListener('click', async () => {
    sqlBtn.disabled = true;
    const combinedSql = queue.map((q) => buildSensorSqlInsert(q.session)).join('\n');
    const sqlBlob = new Blob([combinedSql], { type: 'text/plain' });
    const sqlFile = { fileName: batchSqlFileName(), blob: sqlBlob, mimeType: 'text/plain' };

    await downloadFiles([sqlFile]);
    sqlBtn.disabled = false;
    sqlStatus.textContent = `Arquivo ${sqlFile.fileName} salvo em Downloads.`;
    sqlStatus.className = 'status-text status-success';
  });
}
