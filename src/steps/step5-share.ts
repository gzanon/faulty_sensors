import { namedPhotosFromSession, oneDriveFolderName } from '../services/fileNaming';
import { downloadFiles, photosToFiles } from '../services/shareService';
import { buildSensorSqlInsert, sqlExportFileName } from '../services/sqlExport';
import { addToQueue } from '../services/storage';
import { getSession, resetSession } from '../state/appState';
import { FACES } from '../types/sensor';
import type { Navigate } from './types';

export function renderShare(container: HTMLElement, navigate: Navigate): void {
  const session = getSession();
  const namedPhotos = namedPhotosFromSession(session);

  const wrapper = document.createElement('div');
  wrapper.className = 'screen screen-share';

  const title = document.createElement('h2');
  title.textContent = 'Baixar e registrar';

  const summary = document.createElement('div');
  summary.className = 'card';
  const summaryTitle = document.createElement('p');
  summaryTitle.innerHTML = `<strong>Sensor:</strong> ${session.idSensor}`;
  const summaryDate = document.createElement('p');
  summaryDate.innerHTML = `<strong>Data:</strong> ${new Date(session.dataRegistro).toLocaleString('pt-BR')}`;
  summary.append(summaryTitle, summaryDate);

  if (session.withPhotos) {
    const fileList = document.createElement('ul');
    fileList.className = 'file-list';
    for (const face of FACES) {
      const item = document.createElement('li');
      const named = namedPhotos.find((p) => p.face === face);
      item.textContent = named ? named.fileName : `${face}: faltando`;
      fileList.appendChild(item);
    }
    summary.appendChild(fileList);
  } else {
    const noPhotosNote = document.createElement('p');
    noPhotosNote.className = 'muted';
    noPhotosNote.textContent = 'Cadastro sem fotos (sensor extraviado).';
    summary.appendChild(noPhotosNote);
  }

  if (session.observacoes) {
    const summaryObs = document.createElement('p');
    const obsLabel = document.createElement('strong');
    obsLabel.textContent = 'Observações: ';
    summaryObs.append(obsLabel, document.createTextNode(session.observacoes));
    summary.appendChild(summaryObs);
  }

  const step1 = document.createElement('div');
  step1.className = 'card';
  const step1Title = document.createElement('h3');
  step1Title.textContent = 'Enviar fotos ao OneDrive';
  const step1Hint = document.createElement('p');
  step1Hint.className = 'muted';
  step1Hint.textContent = `As fotos vão para a pasta Downloads do celular. Depois abra o app OneDrive, entre na pasta "${oneDriveFolderName()}" e use "Carregar" para enviá-las.`;
  const shareBtn = document.createElement('button');
  shareBtn.className = 'btn btn-primary btn-large';
  shareBtn.type = 'button';
  shareBtn.textContent = `Baixar ${namedPhotos.length} fotos`;
  const shareStatus = document.createElement('p');
  shareStatus.className = 'status-text';
  step1.append(step1Title, step1Hint, shareBtn, shareStatus);

  const sqlCard = document.createElement('div');
  sqlCard.className = 'card';
  const sqlTitle = document.createElement('h3');
  sqlTitle.textContent = 'Baixar arquivo SQL';
  const sqlHint = document.createElement('p');
  sqlHint.className = 'muted';
  sqlHint.textContent =
    'Gera um arquivo .txt com o comando SQL deste cadastro na pasta Downloads do celular, para carregar no OneDrive.';
  const sqlBtn = document.createElement('button');
  sqlBtn.className = 'btn btn-primary btn-large';
  sqlBtn.type = 'button';
  sqlBtn.textContent = 'Baixar arquivo SQL';
  const sqlStatus = document.createElement('p');
  sqlStatus.className = 'status-text';
  sqlCard.append(sqlTitle, sqlHint, sqlBtn, sqlStatus);

  const finalActions = document.createElement('div');
  finalActions.className = 'actions';

  const homeBtn = document.createElement('button');
  homeBtn.className = 'btn btn-secondary';
  homeBtn.type = 'button';
  homeBtn.textContent = 'Início';
  homeBtn.addEventListener('click', () => navigate('intro'));

  const finishBtn = document.createElement('button');
  finishBtn.className = 'btn btn-secondary';
  finishBtn.type = 'button';
  finishBtn.textContent = 'Novo sensor';
  finishBtn.addEventListener('click', async () => {
    finishBtn.disabled = true;
    await addToQueue(session);
    await resetSession();
    navigate('intro');
  });

  finalActions.append(homeBtn, finishBtn);
  wrapper.append(title, summary);
  if (session.withPhotos) wrapper.appendChild(step1);
  wrapper.append(sqlCard, finalActions);
  container.appendChild(wrapper);

  shareBtn.addEventListener('click', async () => {
    shareBtn.disabled = true;
    shareStatus.className = 'status-text';
    shareStatus.textContent = 'Baixando fotos...';
    await downloadFiles(photosToFiles(namedPhotos));
    shareBtn.disabled = false;
    shareStatus.textContent =
      'Fotos enviadas para Downloads. Se o Chrome perguntar sobre baixar vários arquivos, toque em Permitir.';
    shareStatus.className = 'status-text status-success';
  });

  sqlBtn.addEventListener('click', async () => {
    sqlBtn.disabled = true;
    // .txt/text/plain para o OneDrive e outros apps abrirem o arquivo sem problema.
    const sqlBlob = new Blob([buildSensorSqlInsert(session)], { type: 'text/plain' });
    const sqlFile = { fileName: sqlExportFileName(session), blob: sqlBlob, mimeType: 'text/plain' };

    await downloadFiles([sqlFile]);
    sqlBtn.disabled = false;
    sqlStatus.textContent = `Arquivo ${sqlFile.fileName} salvo em Downloads.`;
    sqlStatus.className = 'status-text status-success';
  });
}
