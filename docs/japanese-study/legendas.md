# Legendas japonesas em blocos no Brave

A extensão exibe uma frase japonesa com furigana e uma tradução estrutural em português brasileiro. A tradução acompanha a ordem dos blocos japoneses. No cartão do Anki, o campo **Translation** continua reservado à tradução natural.

## Primeiro episódio

1. Extraia o ZIP da extensão. Para atualizar uma instalação descompactada no Brave, conserve a pasta anterior, substitua o conteúdo dela pelo do novo ZIP e clique em **Recarregar** em `brave://extensions`. Se for a primeira instalação, ative o modo do desenvolvedor e use **Carregar sem compactação** na pasta que contém `manifest.json`. Atualize as abas do vídeo e da IA.
2. Dê play no **Stremio Web**. Com a aba do vídeo ativa, abra o menu da extensão e clique em **Japanese subtitles**. Se a extensão ainda estiver em inglês para estudo, use **Switch study language to Japanese**. Isso muda também o idioma de estudo do editor.
3. Use **Load subtitles** ou arraste o arquivo para a área tracejada. Carregue o SRT, ASS ou VTT japonês em UTF-8, com até 8 MiB. Se o asbplayer já tiver a faixa, selecione-a diretamente. Se carregou o arquivo somente no Stremio e a extensão não o reconheceu, carregue-o pelo menu da extensão. Desligue a legenda do player se houver duplicação.
4. Para gerar a tradução, abra uma única conversa dedicada com o ChatGPT ou Gemini. Volte ao vídeo e escolha **Automatic**, o provedor e **Translate**. A extensão envia ao chat os textos das falas em lotes, com identificadores para conferência. Não envia o arquivo de vídeo, o áudio, o caminho local, o nome da legenda ou o endereço do vídeo.
5. Pode fechar o menu e assistir. Mantenha o vídeo e a conversa abertos. As falas ainda não traduzidas continuam em japonês. O contador indica quantas falas foram salvas. Ao voltar ao menu na mesma aba, o painel de legendas volta a abrir. Use **Back to settings** para retornar ao menu normal.

## Como assistir

| Controle | Efeito |
| --- | --- |
| **Aligned blocks** | Cada tradução curta fica sob seu bloco japonês. |
| **Two lines** | O japonês aparece acima do português estrutural. |
| **Japanese only** | Esconde o português e mantém as traduções salvas. |
| **Hold key** | Segure **F8** com o foco no vídeo. Solte para ocultar. Troque a tecla em **Hold to reveal** se houver conflito. |
| **When paused** | Mostra a tradução quando você pausa e esconde quando a reprodução continua. |
| **Hold or pause** | Combina as duas formas de conferir a tradução. |
| **Always** | Deixa a tradução à vista durante as falas já processadas. |
| **Offset (seconds)** | Digite o ajuste em segundos e clique em **Apply**. Valores positivos atrasam as duas línguas. Valores negativos adiantam. |

O padrão é **Aligned blocks** com **Hold key**. O furigana usa o dicionário offline e as preferências existentes de tamanho, cor e leitura. Se um bloco cortar uma palavra do dicionário, a extensão evita adivinhar como repartir a leitura.

## Pausar o trabalho, trocar de provedor e guardar uma cópia

- **Stop** interrompe a fila. Uma mensagem que já chegou à IA pode continuar sendo respondida. Antes de retomar, confira se ela terminou. **Resume** pede as falas pendentes.
- A extensão processa até 24 falas por mensagem, com lotes menores para falas longas. Em respostas reconhecidas, ela preserva as falas corretas e tenta novamente as ausentes ou inválidas uma vez. Uma interrupção, um JSON truncado ou uma resposta sem o identificador esperado interrompem o envio. Os limites de mensagens do provedor continuam valendo.
- Para conduzir cada lote, use **Manual → Copy prompt**. Gere a resposta, copie o JSON e volte ao painel do vídeo para clicar em **Paste JSON**. Se o navegador bloquear a leitura da área de transferência, cole no campo que se abrir. Repita até concluir.
- A tradução fica no armazenamento local da extensão. Reabra o mesmo arquivo, mesmo renomeado ou com horários diferentes, para recuperar o progresso. O texto e a ordem das falas processadas precisam coincidir. Trocar de episódio encerra a fila anterior.
- **Export JSON** gera uma cópia completa ou parcial. Use **Import JSON** depois de carregar a legenda correspondente. O arquivo contém o texto japonês e o português. Faça uma cópia antes de remover a extensão ou mudar de perfil do navegador.

## Captura para o Anki

Durante uma fala traduzida, capture a cena pelo atalho habitual. Quando texto, faixa e intervalo original coincidem, o editor japonês mostra os blocos. Clique em um deles para adicioná-lo ao foco ou deixe o foco vazio para estudar a frase inteira. Continue com **Fill** ou o método manual do editor. A análise do cartão é independente da tradução do episódio e tem outro formato de JSON.

A validação protege o japonês original. O sentido das traduções e as leituras de nomes próprios ainda merecem revisão.

## Se algo não aparecer

- Se o painel não encontrar o vídeo, dê play na própria página do Stremio Web, reabra o menu e clique em **Refresh**. Se houver mais de um player, confira o campo **Video**.
- Se nenhuma legenda aparecer, use **Show player subtitles** quando disponível. Verifique também o tempo da primeira fala e o ajuste em **Offset (seconds)**.
- Se aparecer só o japonês, confira se a fala já tem tradução e se **Japanese only** está desligado. Para isolar um conflito com F8, selecione **Always**. Se funcionar, escolha outra tecla ou tente **Fn + F8**.
- Se uma resposta da IA atrasar, confira a conversa antes de clicar em **Resume**. Uma solicitação enviada ainda pode ser concluída. Você também pode usar **Manual** para as falas restantes.
