# Validação visual — revisão de produto

As telas de dashboard, revisão, textos e leitor foram verificadas com dados persistidos. O card de leitura agora mostra uma prévia curta com reticências; o painel de progresso usa os quatro estados pedagógicos solicitados; a revisão abre na central de modos; e o leitor apresenta uma tradução correspondente em cada sentença visível.

O leitor também exibiu um texto concluído na listagem, confirmando que o estado persistido está sendo refletido na interface. A próxima validação deve concentrar-se no mobile, no fluxo de prática livre e na ação reversível de conclusão.

Na verificação mobile, a central de revisão manteve as estatísticas e a hierarquia do modo agendado, enquanto o leitor preservou a separação de sentenças e traduções. A opção de pinyin respeitou a preferência persistida da conta, permanecendo desligada nesta sessão de teste.

Uma sessão sem autenticação confirmou a nova porta de entrada: selo, marca d’água, ponto coral, assinatura chinesa e CTA de OAuth aparecem no mesmo vocabulário editorial do login legado. O login não foi acionado durante a validação.

Uma nova conferência do leitor confirmou tradução de apoio e tradução inline correspondentes à primeira sentença chinesa. O rodapé de conclusão está dentro da área de leitura com rolagem independente; a persistência de concluir e desconcluir foi coberta por teste de mutação do servidor.
