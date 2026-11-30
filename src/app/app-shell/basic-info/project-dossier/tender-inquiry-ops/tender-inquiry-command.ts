export type TenderInquiryCommand = {
    guid: string
    no: string
    documentReceivedDate: string
    submissionDeadline: string
    guaranteeReceivedDate: string
    inquirySentDate: string
    quotedAmount: number | null
    inquiryResultGuid: string | null
    lossReasonGuid: string | null
    winner: string
    winningAmount: number | null
}
