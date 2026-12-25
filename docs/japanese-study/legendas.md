# Legendas japonesas em blocos no Brave

A extensão exibe uma frase japonesa com furigana e uma tradução estrutural em português brasileiro. A tradução acompanha a ordem dos blocos japoneses. No cartão do Anki, o campo **Translation** continua reservado à tradução natural.

Ao ouvir 無理だろ, por exemplo, procure a correspondência com “impossível, né?”. Em 無理かも, a ideia muda para “talvez seja impossível”. A orientação para novas traduções é manter o que ficou implícito em japonês, mesmo que o contexto permita adivinhar de quem se fala. Os modos **Manual** e **Automatic** usam as mesmas instruções em inglês e exemplos em japonês e português. As glosas continuam em português brasileiro. O contexto ajuda a distinguir sentidos, como em 無理しないで (“não se force”).

## Se o episódio já está traduzido

Na aba do vídeo, abra **Japanese subtitles** no menu da extensão. Se necessário, carregue a mesma legenda japonesa em **Load subtitles**. Confira quantas falas estão salvas e escolha **Download format → Download subtitles**. Para um episódio já salvo, não é preciso abrir o chat nem traduzir de novo.

A atualização preserva o texto das traduções anteriores. Para corrigir a ordem visual de um ASS antigo, basta baixar um novo ASS da mesma faixa. Se quiser conferir a nova orientação de tradução, escolha falas ainda não traduzidas. Alterar o horário ou o nome do arquivo não apaga as traduções salvas.

Para corrigir uma fala salva, faça uma cópia em **Export JSON**. Em **Import JSON**, um arquivo de correção pode conter só os itens que quer alterar em `lines`. Mantenha `schema`, `episode`, o número de cada fala e o texto japonês exato. A extensão atualiza apenas os itens incluídos no arquivo e verifica se a legenda corresponde. Depois, baixe o ASS novamente.

## Primeiro episódio

1. Extraia o ZIP da extensão. Para atualizar uma instalação descompactada no Brave, conserve a pasta anterior, substitua o conteúdo dela pelo do novo ZIP e clique em **Recarregar** em `brave://extensions`. Se for a primeira instalação, ative o modo do desenvolvedor e use **Carregar sem compactação** na pasta que contém `manifest.json`. Atualize as abas do vídeo e da IA.
2. Dê play no **Stremio Web**. Com a aba do vídeo ativa, abra o menu da extensão e clique em **Japanese subtitles**. Os controles abrem em uma janela separada, ligada a essa aba. Se a extensão ainda estiver em inglês para estudo, use **Switch study language to Japanese**. Isso muda também o idioma de estudo do editor.
3. Use **Load subtitles** ou arraste o arquivo para a área tracejada. Carregue o SRT, ASS ou VTT japonês em UTF-8, com até 8 MiB. Se o asbplayer já tiver a faixa, selecione-a diretamente. Se carregou o arquivo somente no Stremio e a extensão não o reconheceu, carregue-o pelo menu da extensão. Desligue a legenda do player se houver duplicação.
4. Para gerar a tradução, abra uma única conversa dedicada com o ChatGPT ou Gemini. Na janela de legendas, escolha **Automatic**, o provedor e **Translate**. A extensão envia ao chat os textos das falas em lotes, com identificadores para conferência. Não envia o arquivo de vídeo, o áudio, o caminho local, o nome da legenda ou o endereço do vídeo.
5. Você pode trocar de aba, mover, redimensionar ou minimizar a janela. Ela pode ficar atrás do navegador. Para trazê-la de volta, clique em **Japanese subtitles** na aba do vídeo. Mesmo se fechar os controles, a geração continua. Mantenha as abas do vídeo e da conversa abertas, sem recarregá-las. As falas pendentes continuam em japonês.

A porcentagem aparece no título da janela e, durante a geração, no ícone da extensão na aba do vídeo. O painel mostra quantas falas foram salvas, o lote atual, as pendências, as falhas e o tempo de trabalho desta execução. A estimativa de tempo restante aparece depois de salvar as primeiras falas e pode variar com a velocidade da IA.

## Baixar uma legenda

Em **Download format**, escolha o conteúdo do arquivo. Essa escolha é independente do que você está vendo no vídeo. Clique em **Download subtitles** para salvar. O navegador prepara o arquivo localmente.

| Formato | Resultado |
| --- | --- |
| **SRT · Two lines** | Japonês acima do português na ordem japonesa. Experimente primeiro se tiver dúvidas sobre o player. |
| **SRT · Portuguese** | Só a tradução estrutural, na ordem em que os blocos aparecem. |
| **SRT · Japanese** | Texto japonês da faixa carregada. Funciona mesmo antes de traduzir. A formatação visual do arquivo de origem não é copiada. |
| **ASS · Aligned blocks** | Cada bloco japonês fica centralizado sobre sua tradução. |
| **ASS · Aligned blocks + furigana** | Acrescenta leituras acima dos kanjis pelo dicionário offline. Pode haver omissões e erros, especialmente em nomes próprios. |

Se houver um ajuste de sincronização aplicado, **Apply player offset** vem marcado. Desmarque para salvar com os horários originais. Ao adiantar falas, o início é limitado a zero e falas que já terminaram no instante zero ficam de fora. Se carregar o arquivo ajustado em outro player, comece com o atraso do player em zero.

É possível baixar durante a geração. Quando ainda faltam traduções, a janela avisa e o nome do arquivo inclui `.partial.`. Nesse caso, as opções que incluem português salvam somente as falas já traduzidas nos horários correspondentes. Ao completar a tradução, baixe novamente para ter a versão inteira.

Durante uma sobreposição na mesma faixa, leia de cima para baixo. A fala que começa primeiro fica acima da seguinte. Se as duas começarem juntas, vale a ordem da faixa carregada. Isso se aplica à exibição na extensão e aos dois formatos ASS. Em SRT, o player escolhe como empilhar falas simultâneas.

O formato ASS precisa de um player que respeite estilos e posicionamento. As fontes disponíveis também influenciam o resultado. Se o player empilhar as palavras, use **SRT · Two lines**. Os arquivos baixados são estáticos. Para usar F8, revelar ao pausar ou selecionar blocos no Anki, continue com a legenda japonesa de origem e a tradução salva na extensão.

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

- **Pause** espera a resposta atual e salva as falas válidas antes de pausar. **Cancel pause** cancela a pausa solicitada. Depois que a fila parar, **Resume** continua. Se o último lote concluir o episódio, a geração termina normalmente.
- **Stop** interrompe a fila. Uma mensagem que já chegou à IA pode continuar sendo respondida. Antes de retomar, confira se ela terminou. **Resume** pede as falas pendentes.
- A extensão processa até 24 falas por mensagem, com lotes menores para falas longas. Em respostas reconhecidas, ela preserva as falas corretas e tenta novamente as ausentes ou inválidas uma vez. Uma interrupção, um JSON truncado ou uma resposta sem o identificador esperado interrompem o envio. Se restarem apenas falas com erro, **Retry failed** permite tentar essas falas novamente. Os limites de mensagens do provedor continuam valendo.
- Para conduzir cada lote, use **Manual → Copy prompt**. Gere a resposta, copie o JSON e volte à janela de legendas para clicar em **Paste JSON**. Se o navegador bloquear a leitura da área de transferência, cole no campo que se abrir. Repita até concluir.
- A tradução fica no armazenamento local da extensão. Reabra o mesmo arquivo, mesmo renomeado ou com horários diferentes, para recuperar o progresso. O texto e a ordem das falas processadas precisam coincidir. Trocar de episódio encerra a fila anterior.
- **Export JSON** gera uma cópia completa ou parcial. Use **Import JSON** depois de carregar a legenda correspondente. O arquivo contém o texto japonês e o português. Faça uma cópia antes de remover a extensão ou mudar de perfil do navegador.

## Captura para o Anki

Durante uma fala traduzida, capture a cena pelo atalho habitual. Quando texto, faixa e intervalo original coincidem, o editor japonês mostra os blocos. Clique em um deles para adicioná-lo ao foco ou deixe o foco vazio para estudar a frase inteira. Continue com **Fill** ou o método manual do editor. A análise do cartão é independente da tradução do episódio e tem outro formato de JSON.

A validação protege o japonês original. O sentido das traduções e as leituras de nomes próprios ainda merecem revisão.

## Se algo não aparecer

- Se o painel não encontrar o vídeo, dê play na própria página do Stremio Web, clique em **Refresh** na janela de legendas. Se houver mais de um player, confira o campo **Video**.
- Se nenhuma legenda aparecer, use **Show player subtitles** quando disponível. Verifique também o tempo da primeira fala e o ajuste em **Offset (seconds)**.
- Se aparecer só o japonês, confira se a fala já tem tradução e se **Japanese only** está desligado. Para isolar um conflito com F8, selecione **Always**. Se funcionar, escolha outra tecla ou tente **Fn + F8**.
- Se uma resposta da IA atrasar, confira a conversa antes de clicar em **Resume**. Uma solicitação enviada ainda pode ser concluída. Você também pode usar **Manual** para as falas restantes.
